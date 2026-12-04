import { useEffect, useState } from "react";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import { Poppins } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { HeroUIProvider } from "@heroui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { AuthProvider } from "@context/AuthContext";
import { UserProvider } from "@context/UserContext";

import "@/styles/globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    document.documentElement.classList.add(poppins.variable);
    document.body.classList.add(poppins.className, poppins.variable);
  }, []);

  return (
    <div className={`${poppins.className} ${poppins.variable}`}>
      <QueryClientProvider client={queryClient}>
        <HeroUIProvider navigate={router.push}>
          <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem>
            <UserProvider>
              <AuthProvider>
                <Component {...pageProps} />
              </AuthProvider>
            </UserProvider>
          </ThemeProvider>
        </HeroUIProvider>
      </QueryClientProvider>
    </div>
  );
}
