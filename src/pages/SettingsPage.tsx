import { useAuth } from "@/hooks/useAuth";
import AuthLayout from "@/components/AuthLayout";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  User,
  Mail,
  Shield,
  Crown,
  LogOut,
  HardHat,
} from "lucide-react";

export default function SettingsPage() {
  const { user, logout } = useAuth();

  const tierInfo = {
    free: {
      label: "Free",
      limit: "3 proyek",
      color: "bg-gray-100 text-gray-700",
    },
    pro: {
      label: "Pro",
      limit: "10 proyek",
      color: "bg-blue-100 text-blue-700",
    },
    enterprise: {
      label: "Enterprise",
      limit: "Unlimited",
      color: "bg-purple-100 text-purple-700",
    },
  };

  const currentTier = tierInfo[user?.subscriptionTier as keyof typeof tierInfo] ?? tierInfo.free;

  return (
    <AuthLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pengaturan</h1>
          <p className="text-muted-foreground mt-1">
            Kelola akun dan preferensi Anda
          </p>
        </div>

        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Profil
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg">
                  {user?.name?.charAt(0).toUpperCase() ?? "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-lg font-semibold">
                  {user?.name ?? "Pengguna"}
                </p>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="h-4 w-4" />
                  {user?.email ?? "-"}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Subscription Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5" />
              Langganan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Tier Saat Ini</p>
                <span
                  className={`inline-block mt-1 text-sm px-3 py-1 rounded-full font-medium ${currentTier.color}`}
                >
                  {currentTier.label}
                </span>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Limit Proyek</p>
                <p className="font-medium">{currentTier.limit}</p>
              </div>
            </div>

            <Separator />

            {/* Upgrade options */}
            <div className="grid gap-3 md:grid-cols-3">
              {Object.entries(tierInfo).map(([key, tier]) => (
                <div
                  key={key}
                  className={`p-3 rounded-lg border ${
                    user?.subscriptionTier === key
                      ? "border-primary bg-primary/5"
                      : "border-muted"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {key === "free" ? (
                      <HardHat className="h-4 w-4" />
                    ) : key === "pro" ? (
                      <Crown className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Shield className="h-4 w-4 text-purple-600" />
                    )}
                    <span className="font-medium">{tier.label}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {key === "free"
                      ? "3 proyek, RAB dasar"
                      : key === "pro"
                      ? "10 proyek, QC + export"
                      : "Unlimited, semua fitur"}
                  </p>
                  {user?.subscriptionTier === key ? (
                    <Button size="sm" className="w-full mt-2" disabled>
                      Aktif
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full mt-2"
                      onClick={() =>
                        alert(
                          "Upgrade akan tersedia setelah integrasi payment gateway."
                        )
                      }
                    >
                      {key === "free" ? "Downgrade" : "Upgrade"}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-destructive/20">
          <CardHeader>
            <CardTitle className="text-destructive">Zona Berbahaya</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Keluar dari Akun
            </Button>
          </CardContent>
        </Card>
      </div>
    </AuthLayout>
  );
}
