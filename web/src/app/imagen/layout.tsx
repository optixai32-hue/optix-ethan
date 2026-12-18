import "@/images-app/app.css";
import { redirect } from "next/navigation";
import type { Route } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { requireAuth } from "@/lib/auth/svcSS";
import { ProjectsProvider } from "@/lib/projects/providers";
import { VoiceModeProvider } from "@/providers/VoiceModeProvider";
import AppSidebar from "@/sections/sidebar/AppSidebar";
import { RootLayout } from "@opal/layouts";

export interface LayoutProps {
  children: React.ReactNode;
}

export default async function Layout({ children }: LayoutProps) {
  noStore();

  const authResult = await requireAuth();
  if (authResult.redirect) {
    redirect(authResult.redirect as Route);
  }

  return (
    <ProjectsProvider>
      <VoiceModeProvider>
        <RootLayout.Root>
          <AppSidebar />
          <RootLayout.App>
            {/* Imagen is a fixed full-height studio: no document/main scroller. */}
            <RootLayout.MainContent>
              <div className="h-full overflow-hidden">{children}</div>
            </RootLayout.MainContent>
          </RootLayout.App>
        </RootLayout.Root>
      </VoiceModeProvider>
    </ProjectsProvider>
  );
}
