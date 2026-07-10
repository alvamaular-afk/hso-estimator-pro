import { useParams, useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import AuthLayout from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Calculator,
  CalendarDays,
  MapPin,
  User,
  FileText,
  Clock,
} from "lucide-react";

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const projectId = Number(id);

  const { data: project, isLoading } = trpc.project.get.useQuery(
    { id: projectId },
    { enabled: !!projectId }
  );

  const { data: rabVersions } = trpc.rab.listVersions.useQuery(
    { projectId },
    { enabled: !!projectId }
  );

  if (isLoading) {
    return (
      <AuthLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AuthLayout>
    );
  }

  if (!project) {
    return (
      <AuthLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">Proyek tidak ditemukan</h2>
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
        {/* Back + Title */}
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/projects")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
          <h1 className="text-2xl font-bold tracking-tight mt-2">
            {project.name}
          </h1>
          <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
            {project.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {project.location}
              </span>
            )}
            {project.clientName && (
              <span className="flex items-center gap-1">
                <User className="h-4 w-4" />
                {project.clientName}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {new Date(project.createdAt).toLocaleDateString("id-ID")}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                project.status === "active"
                  ? "bg-green-100 text-green-700"
                  : project.status === "completed"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-gray-100 text-gray-700"
              }`}
            >
              {project.status === "active"
                ? "Aktif"
                : project.status === "completed"
                ? "Selesai"
                : "Arsip"}
            </span>
          </div>
        </div>

        {/* Description */}
        {project.description && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground">{project.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="rab" className="space-y-4">
          <TabsList>
            <TabsTrigger value="rab">
              <Calculator className="mr-2 h-4 w-4" />
              RAB
            </TabsTrigger>
            <TabsTrigger value="schedule">
              <CalendarDays className="mr-2 h-4 w-4" />
              Jadwal
            </TabsTrigger>
            <TabsTrigger value="info">
              <FileText className="mr-2 h-4 w-4" />
              Info
            </TabsTrigger>
          </TabsList>

          {/* RAB Tab */}
          <TabsContent value="rab" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">Versi RAB</h3>
              <Button
                size="sm"
                onClick={() => navigate(`/rab?projectId=${projectId}`)}
              >
                <Calculator className="mr-2 h-4 w-4" />
                Hitung RAB Baru
              </Button>
            </div>

            {rabVersions && rabVersions.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {rabVersions.map((v) => (
                  <Card key={v.id}>
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-base">
                          {v.versionName}
                        </CardTitle>
                        <span
                          className={`text-xs px-2 py-1 rounded-full ${
                            v.status === "approved"
                              ? "bg-green-100 text-green-700"
                              : v.status === "rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {v.status}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Total HPP
                          </span>
                          <span className="font-medium">
                            Rp {v.totalHpp?.toLocaleString("id-ID") ?? 0}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Overhead ({v.overheadPercent}%)
                          </span>
                          <span>
                            Rp{" "}
                            {v.overheadAmount?.toLocaleString("id-ID") ?? 0}
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span className="font-semibold">Grand Total</span>
                          <span className="font-bold">
                            Rp {v.grandTotal?.toLocaleString("id-ID") ?? 0}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground pt-1">
                          <span>
                            {new Date(v.createdAt).toLocaleDateString("id-ID")}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-auto py-0 px-2"
                            onClick={() => navigate(`/rab/${v.id}`)}
                          >
                            Detail
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="text-center py-8 text-muted-foreground">
                  <Calculator className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Belum ada RAB untuk proyek ini</p>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => navigate(`/rab?projectId=${projectId}`)}
                  >
                    <Calculator className="mr-2 h-4 w-4" />
                    Buat RAB Pertama
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Schedule Tab */}
          <TabsContent value="schedule">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">Jadwal Pelaksanaan</h3>
              <Button
                size="sm"
                onClick={() => navigate(`/schedule?projectId=${projectId}`)}
              >
                <CalendarDays className="mr-2 h-4 w-4" />
                Buat Jadwal
              </Button>
            </div>
            <Card className="mt-4">
              <CardContent className="text-center py-8 text-muted-foreground">
                <CalendarDays className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>Belum ada jadwal untuk proyek ini</p>
                <Button
                  variant="outline"
                  className="mt-3"
                  onClick={() => navigate(`/schedule?projectId=${projectId}`)}
                >
                  <CalendarDays className="mr-2 h-4 w-4" />
                  Generate dari RAB
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Info Tab */}
          <TabsContent value="info">
            <Card>
              <CardHeader>
                <CardTitle>Detail Proyek</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">ID</span>
                  <span className="col-span-2">{project.id}</span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">Nama</span>
                  <span className="col-span-2">{project.name}</span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">Lokasi</span>
                  <span className="col-span-2">
                    {project.location ?? "-"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">Klien</span>
                  <span className="col-span-2">
                    {project.clientName ?? "-"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <span className="col-span-2 capitalize">
                    {project.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <span className="text-muted-foreground">Dibuat</span>
                  <span className="col-span-2">
                    {new Date(project.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
                {project.startDate && (
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <span className="text-muted-foreground">Mulai</span>
                    <span className="col-span-2">
                      {new Date(project.startDate).toLocaleDateString("id-ID")}
                    </span>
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
