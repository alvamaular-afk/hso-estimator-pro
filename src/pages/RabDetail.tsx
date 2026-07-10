import { useParams, useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ArrowLeft, Calculator, CheckCircle, AlertTriangle, Download } from "lucide-react";

export default function RabDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const versionId = Number(id);

  const { data: rab, isLoading } = trpc.rab.get.useQuery(
    { versionId },
    { enabled: !!versionId }
  );

  const qcMutation = trpc.rab.qc.useMutation({
    onSuccess: () => {
      window.location.reload();
    },
  });

  const exportMutation = trpc.export.rabExcel.useMutation({
    onSuccess: (data) => {
      // Download base64 file
      const byteCharacters = atob(data.data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: data.mimeType });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
  });

  if (isLoading) {
    return (
      <AuthLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </AuthLayout>
    );
  }

  if (!rab) {
    return (
      <AuthLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">RAB tidak ditemukan</h2>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => navigate("/projects")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/projects/${rab.projectId}`)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
          <div className="flex items-center justify-between mt-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                <Calculator className="h-6 w-6" />
                RAB {rab.versionName}
              </h1>
              <p className="text-muted-foreground mt-1">
                Dibuat: {new Date(rab.createdAt).toLocaleString("id-ID")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportMutation.mutate({ versionId })}
                disabled={exportMutation.isPending}
              >
                {exportMutation.isPending ? (
                  "Exporting..."
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export Excel
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => qcMutation.mutate({ versionId })}
                disabled={qcMutation.isPending}
              >
                {qcMutation.isPending ? (
                  "Menjalankan QC..."
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    QC Check
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  navigate(
                    `/schedule?projectId=${rab.projectId}&rabVersionId=${versionId}`
                  )
                }
              >
                Generate Jadwal
              </Button>
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total HPP</p>
                <p className="text-xl font-bold">
                  Rp {rab.totalHpp?.toLocaleString("id-ID") ?? 0}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Overhead ({rab.overheadPercent}%)
                </p>
                <p className="text-xl font-bold">
                  Rp {rab.overheadAmount?.toLocaleString("id-ID") ?? 0}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Grand Total</p>
                <p className="text-xl font-bold text-primary">
                  Rp {rab.grandTotal?.toLocaleString("id-ID") ?? 0}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    rab.status === "approved"
                      ? "bg-green-100 text-green-700"
                      : rab.status === "rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {rab.status ?? "draft"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Items Table */}
        <Tabs defaultValue="items">
          <TabsList>
            <TabsTrigger value="items">Item RAB</TabsTrigger>
            <TabsTrigger value="qc">QC Report</TabsTrigger>
          </TabsList>

          <TabsContent value="items">
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>No</TableHead>
                        <TableHead>WBS</TableHead>
                        <TableHead>Uraian</TableHead>
                        <TableHead>Volume</TableHead>
                        <TableHead className="text-right">
                          Harga Material (Rp)
                        </TableHead>
                        <TableHead className="text-right">
                          Harga Upah (Rp)
                        </TableHead>
                        <TableHead className="text-right">
                          HPP Satuan (Rp)
                        </TableHead>
                        <TableHead className="text-right">
                          Jumlah HPP (Rp)
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rab.items?.map((item: any, idx: number) => (
                        <TableRow key={item.id}>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {item.wbsCode}
                          </TableCell>
                          <TableCell>{item.uraian}</TableCell>
                          <TableCell>
                            {item.volume} {item.satuan}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.hargaMaterial?.toLocaleString("id-ID")}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.hargaUpah?.toLocaleString("id-ID")}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {item.hppSatuan?.toLocaleString("id-ID")}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {item.jumlahHpp?.toLocaleString("id-ID")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="qc">
            <Card>
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-muted-foreground">QC Check untuk RAB ini</p>
                <Button
                  variant="outline"
                  className="mt-3"
                  size="sm"
                  onClick={() => qcMutation.mutate({ versionId })}
                  disabled={qcMutation.isPending}
                >
                  {qcMutation.isPending
                    ? "Menjalankan..."
                    : "Jalankan QC Check"}
                </Button>
                {qcMutation.data && (
                  <div
                    className={`mt-4 p-4 rounded-lg text-left ${
                      qcMutation.data.status === "pass"
                        ? "bg-green-50 border border-green-200"
                        : qcMutation.data.status === "pass_warnings"
                        ? "bg-yellow-50 border border-yellow-200"
                        : "bg-red-50 border border-red-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      {qcMutation.data.status === "pass" ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-yellow-600" />
                      )}
                      <span className="font-semibold uppercase">
                        {qcMutation.data.status}
                      </span>
                    </div>
                    <p className="text-sm">{qcMutation.data.summary}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AuthLayout>
  );
}
