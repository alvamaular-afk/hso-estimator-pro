import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import AuthLayout from "@/components/AuthLayout";
import {
  FolderOpen,
  Calculator,
  CalendarDays,
  TrendingUp,
  ArrowRight,
  Plus,
} from "lucide-react";
import { useNavigate } from "react-router";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: projects, isLoading: projectsLoading } =
    trpc.project.list.useQuery({ page: 1, limit: 5 });

  const stats = [
    {
      title: "Total Proyek",
      value: projects?.total ?? 0,
      icon: FolderOpen,
      path: "/projects",
    },
    {
      title: "RAB Dibuat",
      value: 0, // Will be populated from API
      icon: Calculator,
      path: "/rab",
    },
    {
      title: "Jadwal Aktif",
      value: projects?.items?.filter((p) => p.status === "active").length ?? 0,
      icon: CalendarDays,
      path: "/schedule",
    },
    {
      title: "Tier",
      value: user?.subscriptionTier === "free" ? "Free" : user?.subscriptionTier === "pro" ? "Pro" : "Enterprise",
      icon: TrendingUp,
      path: "/settings",
    },
  ];

  return (
    <AuthLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Selamat Datang, {user?.name ?? "Pengguna"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Kelola proyek konstruksi Anda dengan HSO Estimator Pro
            </p>
          </div>
          <Button onClick={() => navigate("/projects/new")}>
            <Plus className="mr-2 h-4 w-4" />
            Proyek Baru
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card
              key={stat.title}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(stat.path)}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recent Projects */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Proyek Terbaru</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/projects")}
            >
              Lihat Semua
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {projectsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : projects?.items && projects.items.length > 0 ? (
              <div className="divide-y">
                {projects.items.slice(0, 5).map((project) => (
                  <div
                    key={project.id}
                    className="flex items-center justify-between py-3 cursor-pointer hover:bg-muted/50 px-2 rounded"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    <div>
                      <p className="font-medium">{project.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {project.location ?? "Lokasi tidak ditentukan"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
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
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <FolderOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>Belum ada proyek</p>
                <Button
                  variant="outline"
                  className="mt-3"
                  onClick={() => navigate("/projects/new")}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Buat Proyek Pertama
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/rab")}
          >
            <CardContent className="pt-6">
              <Calculator className="h-8 w-8 text-primary mb-3" />
              <h3 className="font-semibold">Hitung RAB</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Buat estimasi biaya dengan HPP transparent
              </p>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/schedule")}
          >
            <CardContent className="pt-6">
              <CalendarDays className="h-8 w-8 text-primary mb-3" />
              <h3 className="font-semibold">Jadwal & Kurva S</h3>
              <p className="text-sm text-muted-foreground mt-1">
                CPM/PERT scheduling dengan critical path
              </p>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/projects")}
          >
            <CardContent className="pt-6">
              <FolderOpen className="h-8 w-8 text-primary mb-3" />
              <h3 className="font-semibold">Kelola Proyek</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Lihat dan kelola semua proyek Anda
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AuthLayout>
  );
}
