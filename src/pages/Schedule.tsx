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
import { Label } from "@/components/ui/label";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  CalendarDays,
  Play,
  ArrowLeft,
  Clock,
  TrendingUp,
  AlertCircle,
} from "lucide-react";

export default function Schedule() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [projectId, setProjectId] = useState<number>(
    Number(searchParams.get("projectId") || 0)
  );
  const [rabVersionId, setRabVersionId] = useState<number>(
    Number(searchParams.get("rabVersionId") || 0)
  );
  const [granularity, setGranularity] = useState<string>("weekly");

  const utils = trpc.useUtils();

  const { data: projects } = trpc.project.list.useQuery(
    { page: 1, limit: 100 },
    { staleTime: 60000 }
  );

  const { data: rabVersions } = trpc.rab.listVersions.useQuery(
    { projectId },
    { enabled: projectId > 0 }
  );

  const buildMutation = trpc.schedule.build.useMutation({
    onSuccess: () => {
      utils.invalidate();
    },
  });

  const [result, setResult] = useState<any>(null);

  const handleBuild = () => {
    if (!rabVersionId) return;
    buildMutation.mutate(
      { rabVersionId, granularity: granularity as "daily" | "weekly" | "monthly" },
      {
        onSuccess: (data) => {
          setResult(data);
        },
      }
    );
  };

  // Chart data
  const chartData =
    result?.kurvaS?.points?.map((p: any) => ({
      period: `P${p.period}`,
      cumulative: p.cumulativeBudget,
      periodBudget: p.periodBudget,
      progress: p.progressPct,
    })) ?? [];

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
              <CalendarDays className="h-6 w-6" />
              Jadwal & Kurva S
            </h1>
            <p className="text-muted-foreground mt-1">
              CPM/PERT scheduling dengan Kurva S (BCWS)
            </p>
          </div>
        </div>

        {!result ? (
          /* INPUT FORM */
          <Card>
            <CardHeader>
              <CardTitle>Generate Jadwal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label>Pilih Proyek</Label>
                  <Select
                    value={projectId ? String(projectId) : ""}
                    onValueChange={(v) => {
                      setProjectId(Number(v));
                      setRabVersionId(0);
                    }}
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
                  <Label>Versi RAB</Label>
                  <Select
                    value={rabVersionId ? String(rabVersionId) : ""}
                    onValueChange={(v) => setRabVersionId(Number(v))}
                    disabled={!projectId}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          projectId
                            ? "Pilih versi RAB..."
                            : "Pilih proyek dulu"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {rabVersions?.map((v) => (
                        <SelectItem key={v.id} value={String(v.id)}>
                          {v.versionName} — Rp{" "}
                          {v.grandTotal?.toLocaleString("id-ID")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Granularitas</Label>
                  <Select value={granularity} onValueChange={setGranularity}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Harian</SelectItem>
                      <SelectItem value="weekly">Mingguan</SelectItem>
                      <SelectItem value="monthly">Bulanan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={handleBuild}
                  disabled={!rabVersionId || buildMutation.isPending}
                  size="lg"
                >
                  <Play className="mr-2 h-4 w-4" />
                  {buildMutation.isPending
                    ? "Membangun Jadwal..."
                    : "Build CPM & Kurva S"}
                </Button>
              </div>

              {buildMutation.error && (
                <div className="flex items-center gap-2 text-destructive bg-destructive/10 p-3 rounded">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm">
                    {buildMutation.error.message}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          /* RESULT VIEW */
          <div className="space-y-6">
            {/* Summary */}
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Durasi Critical Path
                    </span>
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {Math.round(result.cpDuration * 10) / 10} hari
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Durasi Kalender
                    </span>
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {result.calendarDays} hari
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Total Budget
                    </span>
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    Rp {result.totalBudget?.toLocaleString("id-ID")}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Aktivitas Kritis
                    </span>
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {result.numberOfCriticalActivities} /{" "}
                    {result.numberOfActivities}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="kurva">
              <TabsList>
                <TabsTrigger value="kurva">
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Kurva S (BCWS)
                </TabsTrigger>
                <TabsTrigger value="activities">
                  <CalendarDays className="mr-2 h-4 w-4" />
                  Aktivitas
                </TabsTrigger>
                <TabsTrigger value="critical">
                  <AlertCircle className="mr-2 h-4 w-4" />
                  Critical Path
                </TabsTrigger>
              </TabsList>

              {/* Kurva S Tab */}
              <TabsContent value="kurva" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Kurva S — Budgeted Cost of Work Scheduled (BCWS)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="period" />
                        <YAxis
                          tickFormatter={(v) =>
                            `Rp ${(v / 1000000).toFixed(1)}M`
                          }
                        />
                        <Tooltip
                          formatter={(value: any, name: string) => [
                            name === "cumulative"
                              ? `Rp ${Number(value).toLocaleString("id-ID")}`
                              : value,
                            name === "cumulative"
                              ? "Kumulatif"
                              : "Per Periode",
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="cumulative"
                          stroke="#2563eb"
                          fill="#3b82f6"
                          fillOpacity={0.2}
                          strokeWidth={2}
                          name="cumulative"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Kurva S Data Table */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Data Kurva S</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-96">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Periode</TableHead>
                            <TableHead className="text-right">
                              Budget Periode
                            </TableHead>
                            <TableHead className="text-right">
                              Budget Kumulatif
                            </TableHead>
                            <TableHead className="text-right">
                              Progress %
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.kurvaS?.points?.map((p: any) => (
                            <TableRow key={p.period}>
                              <TableCell>Periode {p.period}</TableCell>
                              <TableCell className="text-right">
                                Rp{" "}
                                {p.periodBudget?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                Rp{" "}
                                {p.cumulativeBudget?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell className="text-right">
                                {p.progressPct}%
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Activities Tab */}
              <TabsContent value="activities">
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>ID</TableHead>
                            <TableHead>WBS</TableHead>
                            <TableHead>Nama</TableHead>
                            <TableHead className="text-right">
                              Durasi (hari)
                            </TableHead>
                            <TableHead className="text-right">ES</TableHead>
                            <TableHead className="text-right">EF</TableHead>
                            <TableHead className="text-right">TF</TableHead>
                            <TableHead className="text-right">
                              Budget (Rp)
                            </TableHead>
                            <TableHead>Kritis</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.activities?.map((act: any) => (
                            <TableRow
                              key={act.id}
                              className={
                                act.isCritical ? "bg-red-50/50" : undefined
                              }
                            >
                              <TableCell className="font-mono text-xs">
                                {act.id}
                              </TableCell>
                              <TableCell className="font-mono text-xs">
                                {act.wbsCode}
                              </TableCell>
                              <TableCell>{act.name}</TableCell>
                              <TableCell className="text-right">
                                {Math.round(act.duration * 10) / 10}
                              </TableCell>
                              <TableCell className="text-right">
                                {Math.round(act.es * 10) / 10}
                              </TableCell>
                              <TableCell className="text-right">
                                {Math.round(act.ef * 10) / 10}
                              </TableCell>
                              <TableCell
                                className={`text-right ${
                                  act.tf < 0.01
                                    ? "text-red-600 font-semibold"
                                    : ""
                                }`}
                              >
                                {Math.round(act.tf * 10) / 10}
                              </TableCell>
                              <TableCell className="text-right">
                                {act.budget?.toLocaleString("id-ID")}
                              </TableCell>
                              <TableCell>
                                {act.isCritical ? (
                                  <span className="text-xs px-2 py-1 rounded-full bg-red-100 text-red-700 font-semibold">
                                    KRITIS
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Critical Path Tab */}
              <TabsContent value="critical">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Critical Path ({result.numberOfCriticalActivities}{" "}
                      aktivitas)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {result.activities
                        ?.filter((a: any) => a.isCritical)
                        .map((act: any, idx: number) => (
                          <div
                            key={act.id}
                            className="flex items-center gap-3"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-red-100 text-red-700 text-xs flex items-center justify-center font-bold">
                                {idx + 1}
                              </span>
                              <span className="font-medium">{act.name}</span>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              ({Math.round(act.duration * 10) / 10} hari)
                            </span>
                            {idx < result.numberOfCriticalActivities - 1 && (
                              <span className="text-muted-foreground">→</span>
                            )}
                          </div>
                        ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null);
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Generate Baru
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate(`/projects/${result.projectId || projectId}`)}
              >
                Lihat di Proyek
              </Button>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
