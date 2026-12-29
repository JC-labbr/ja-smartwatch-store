import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'J&A Smartwatch | Seu tempo passa por aqui!',
  description: 'Catálogo oficial J&A Smartwatch - Smartwatches, pulseiras e acessórios premium.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className={`${inter.className} bg-[#09090B] text-[#F8FAFC] antialiased selection:bg-[#D4AF37] selection:text-black`}>
        {children}
      </body>
    </html>
  );
}
