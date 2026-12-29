import { Suspense } from 'react';
import { connection } from 'next/server';
import { sql } from '@/lib/db';
import StoreFront from '@/components/StoreFront';
import { Product } from '@/types/store';

async function CatalogContent() {
  await connection(); // Garante leitura em tempo real do banco Neon no Next.js 16

  let products: Product[] = [];
  try {
    const rows = await sql`
      SELECT 
        p.*,
        COALESCE(
          (SELECT json_agg(pi.image_url ORDER BY pi.display_order ASC)
           FROM product_images pi WHERE pi.product_id = p.id), '[]'
        ) AS images,
        COALESCE(
          (SELECT json_agg(pv.* ORDER BY pv.id ASC)
           FROM product_variations pv WHERE pv.product_id = p.id), '[]'
        ) AS variations
      FROM products p
      WHERE p.is_active = TRUE
      ORDER BY p.created_at DESC
    `;
    products = rows as Product[];
  } catch (error) {
    console.error('Erro ao carregar produtos:', error);
  }

  return <StoreFront initialProducts={products} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-[#D4AF37]">
          Carregando catálogo J&A Smartwatch...
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}