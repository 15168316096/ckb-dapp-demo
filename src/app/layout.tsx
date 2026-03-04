import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/src/components/Providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Nervos DAO",
  description:
    "Deposit and withdraw CKB from Nervos DAO to earn secondary issuance rewards",
};

/**
 * Suppress unhandled promise rejections from wallet extension probing.
 * CCC's WebComponentConnector calls isConnected() on all registered signers
 * (including MetaMask) even when a different wallet is active. These errors
 * are harmless noise from extensions, not from application code.
 */
const suppressWalletProbeErrors = `
  window.addEventListener('unhandledrejection', function(e) {
    var msg = e && e.reason && (e.reason.message || String(e.reason));
    if (msg && (
      msg.includes('rate limited') ||
      msg.includes('Failed to connect to MetaMask') ||
      msg.includes('MetaMask extension not found')
    )) {
      e.preventDefault();
    }
  });
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: suppressWalletProbeErrors }} />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
