import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calculator,
  Plus,
  Trash2,
  Save,
  Play,
  ArrowLeft,
  CheckCircle,
} from "lucide-react";

const WBS_OPTIONS = [
  { code: "WBS-01A", name: "Pekerjaan Bongkaran" },
  { code: "WBS-01B", name: "Pekerjaan Galian Tanah" },
  { code: "WBS-02A", name: "Pekerjaan Pilecap" },
  { code: "WBS-02B", name: "Pekerjaan Sloof/Balok" },
  { code: "WBS-02C", name: "Pekerjaan Plat Lantai" },
  { code: "WBS-02D", name: "Pekerjaan Tangga" },
  { code: "WBS-02E", name: "Pekerjaan Kolom" },
  { code: "WBS-03A", name: "Pekerjaan Dinding Hebel" },
  { code: "WBS-03B", name: "Pekerjaan Dinding Bata" },
  { code: "WBS-03C", name: "Pekerjaan Plafon Gypsum" },
  { code: "WBS-04A", name: "Pekerjaan Keramik/Granit" },
  { code: "WBS-04B", name: "Pekerjaan Screed" },
  { code: "WBS-04C", name: "Pekerjaan Waterproofing" },
  { code: "WBS-04D", name: "Pekerjaan Pengecatan" },
  { code: "WBS-05A", name: "Pekerjaan Baja Ringan" },
  { code: "WBS-05B", name: "Pekerjaan Atap Spandek" },
  { code: "WBS-05C", name: "Pekerjaan Kanopi" },
  { code: "WBS-06A", name: "Pekerjaan Instalasi Listrik" },
];

const SATUAN_OPTIONS = ["m2", "m3", "m", "titik", "unit", "ls", "kg", "btg"];

interface BoqItem {
  id: string;
  wbsCode: string;
  uraian: string;
  volume: number;
  satuan: string;
}

export default function RabCalculator() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectIdParam = searchParams.get("projectId");

  const [projectId, setProjectId] = useState<number>(
    projectIdParam ? Number(projectIdParam) : 0
  );
  const [overheadPercent, setOverheadPercent] = useState(10);
  const [items, setItems] = useState<BoqItem[]>([]);
  const [result, setResult] = useState<any>(null);

  const utils = trpc.useUtils();
  const { data: projects } = trpc.project.list.useQuery(
    { page: 1, limit: 100 },
    { staleTime: 60000 }
  );

  const calculateMutation = trpc.rab.calculate.useMutation({
    onSuccess: (data) => {
      setResult(data);
      utils.project.list.invalidate();
    },
  });

  const addItem = () => {
    setItems([
      ...items,
      {
        id: crypto.randomUUID(),
        wbsCode: "WBS-02A",
        uraian: "",
        volume: 1,
        satuan: "m3",
      },
    ]);
  };

  const updateItem = (id: string, field: keyof BoqItem, value: any) => {
    const wbs = WBS_OPTIONS.find((w) => w.code === value);
    setItems(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: value,
              ...(field === "wbsCode" && wbs
                ? { uraian: item.uraian || wbs.name }
                : {}),
            }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
  };

  const handleCalculate = () => {
    if (!projectId || items.length === 0) return;
    calculateMutation.mutate({
      projectId,
      boq: items.map((i) => ({
        wbsCode: i.wbsCode,
        uraian: i.uraian || WBS_OPTIONS.find((w) => w.code === i.wbsCode)?.name || i.wbsCode,
        volume: i.volume,
        satuan: i.satuan,
      })),
      overheadPercent,
    });
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/projects")}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali
            </Button>
            <h1 className="text-2xl font-bold tracking-tight mt-2 flex items-center gap-2">
              <Calculator className="h-6 w-6" />
              Kalkulator RAB
            </h1>
            <p className="text-muted-foreground mt-1">
              Hitung RAB dengan HPP transparent (Material + Upah)
            </p>
          </div>
        </div>

        {!result ? (
          /* INPUT FORM */
          <div className="space-y-4">
            {/* Project Selection */}
            <Card>
              <CardContent className="pt-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label>Pilih Proyek *</Label>
                    <Select
                      value={projectId ? String(projectId) : ""}
                      onValueChange={(v) => setProjectId(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih proyek..." />
                      </SelectTrigger>
                      <SelectContent>
                        {projects?.items?.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Overhead & Profit (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={50}
                      value={overheadPercent}
                      onChange={(e) =>
                        setOverheadPercent(Number(e.target.value))
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* BOQ Items */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Bill of Quantities</CardTitle>
                <Button size="sm" variant="outline" onClick={addItem}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah Item
                </Button>
              </CardHeader>
              <CardContent>
                {items.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[140px]">WBS Code</TableHead>
                        <TableHead>Uraian Pekerjaan</TableHead>
                        <TableHead className="w-[100px]">Volume</TableHead>
                        <TableHead className="w-[80px]">Satuan</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Select
                              value={item.wbsCode}
                              onValueChange={(v) =>
                                updateItem(item.id, "wbsCode", v)
                              }
                            >
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {WBS_OPTIONS.map((wbs) => (
                                  <SelectItem key={wbs.code} value={wbs.code}>
                                    {wbs.code}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Input
                              value={item.uraian}
                              onChange={(e) =>
                                updateItem(item.id, "uraian", e.target.value)
                              }
                              placeholder="Uraian pekerjaan..."
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={0}
                              step={0.01}
                              value={item.volume}
                              onChange={(e) =>
                                updateItem(
                                  item.id,
                                  "volume",
                                  Number(e.target.value)
                                )
                              }
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Select
                              value={item.satuan}
                              onValueChange={(v) =>
                                updateItem(item.id, "satuan", v)
                              }
                            >
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {SATUAN_OPTIONS.map((s) => (
                                  <SelectItem key={s} value={s}>
                                    {s}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => removeItem(item.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Plus className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p>Belum ada item BOQ</p>
                    <Button
                      variant="outline"
                      className="mt-3"
                      size="sm"
                      onClick={addItem}
                    >
                      Tambah Item Pertama
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Calculate Button */}
            <div className="flex justify-end">
              <Button
                size="lg"
                onClick={handleCalculate}
                disabled={
                  !projectId || items.length === 0 || calculateMutation.isPending
                }
              >
                <Play className="mr-2 h-4 w-4" />
                {calculateMutation.isPending
                  ? "Menghitung..."
                  : "Hitung RAB"}
              </Button>
            </div>
          </div>
        ) : (
          /* RESULT VIEW */
          <div className="space-y-4">
            <Card className="border-green-200 bg-green-50/50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-green-700 mb-4">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-semibold">
                    RAB Berhasil Dihitung — Versi {result.version}
                  </span>
                </div>

                <Tabs defaultValue="breakdown">
                  <TabsList>
                    <TabsTrigger value="breakdown">HPP Detail</TabsTrigger>
                    <TabsTrigger value="recap">Rekapitulasi</TabsTrigger>
                  </TabsList>

                  <TabsContent value="breakdown" className="mt-4">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>WBS</TableHead>
                            <TableHead>Uraian</TableHead>
                            <TableHead>Volume</TableHead>
                            <TableHead className="text-right">
                              Harga Material
                            </TableHead>
                            <TableHead className="text-right">
                              Harga Upah
                            </TableHead>
                            <TableHead className="text-right">
                              HPP Satuan
                            </TableHead>
                            <TableHead className="text-right">
                              Jumlah HPP
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.items?.map((item: any, idx: number) => (
                            <TableRow key={idx}>
                              <TableCell className="font-mono text-xs">
                                {item.wbsCode}
                              </TableCell>
                              <TableCell>{item.uraian}</TableCell>
                              <TableCell>
                                {item.volume} {item.satuan}
                              </TableCell>
                              <TableCell className="text-right">
                                Rp{" "}
                                {item.hargaMaterial?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell className="text-right">
                                Rp {item.hargaUpah?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                Rp {item.hppSatuan?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell className="text-right font-semibold">
                                Rp {item.jumlahHpp?.toLocaleString("id-ID")}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </TabsContent>

                  <TabsContent value="recap" className="mt-4">
                    <div className="max-w-md space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Total HPP Semua Item
                        </span>
                        <span className="font-medium">
                          Rp {result.totalHpp?.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Overhead & Profit ({result.overheadPercent}%)
                        </span>
                        <span>
                          Rp {result.overheadAmount?.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between text-lg font-bold border-t pt-2">
                        <span>GRAND TOTAL RAB</span>
                        <span className="text-primary">
                          Rp {result.grandTotal?.toLocaleString("id-ID")}
                        </span>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null);
                  setItems([]);
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Hitung Baru
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate(`/projects/${projectId}`)}
              >
                <Save className="mr-2 h-4 w-4" />
                Lihat di Proyek
              </Button>
              <Button
                onClick={() =>
                  navigate(`/schedule?projectId=${projectId}&rabVersionId=${result.rabVersionId}`)
                }
              >
                <Calculator className="mr-2 h-4 w-4" />
                Generate Jadwal & Kurva S
              </Button>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
