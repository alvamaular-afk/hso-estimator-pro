import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { HardHat, Calculator, CalendarDays, TrendingUp } from "lucide-react";

function getOAuthUrl() {
  const kimiAuthUrl = import.meta.env.VITE_KIMI_AUTH_URL;
  const appID = import.meta.env.VITE_APP_ID;
  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const state = btoa(redirectUri);

  const url = new URL(`${kimiAuthUrl}/api/oauth/authorize`);
  url.searchParams.set("client_id", appID);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "profile");
  url.searchParams.set("state", state);

  return url.toString();
}

const features = [
  { icon: Calculator, label: "RAB dengan HPP Transparent" },
  { icon: CalendarDays, label: "Jadwal CPM/PERT + Kurva S" },
  { icon: TrendingUp, label: "QC & Validasi Otomatis" },
];

export default function Login() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div className="w-full max-w-sm px-4">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center">
            <HardHat className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">HSO Estimator</h1>
            <p className="text-xs text-muted-foreground">Pro</p>
          </div>
        </div>

        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-lg">Masuk ke Platform</CardTitle>
            <CardDescription>
              Kelola proyek konstruksi Anda secara profesional
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              className="w-full"
              size="lg"
              onClick={() => {
                window.location.href = getOAuthUrl();
              }}
            >
              Sign in with Kimi
            </Button>

            <Separator />

            {/* Features */}
            <div className="space-y-3">
              {features.map((f) => (
                <div key={f.label} className="flex items-center gap-3 text-sm text-muted-foreground">
                  <f.icon className="h-4 w-4 shrink-0" />
                  <span>{f.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          HSO Estimator Pro — Powered by 5 Construction AI Skills
        </p>
      </div>
    </div>
  );
}
