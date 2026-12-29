import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const products = await sql`
      SELECT 
        p.*,
        s.name AS supplier_name,
        COALESCE(
          (SELECT json_agg(pi.image_url ORDER BY pi.display_order ASC)
           FROM product_images pi WHERE pi.product_id = p.id), '[]'
        ) AS images,
        COALESCE(
          (SELECT json_agg(pv.* ORDER BY pv.id ASC)
           FROM product_variations pv WHERE pv.product_id = p.id), '[]'
        ) AS variations
      FROM products p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      ORDER BY p.created_at DESC
    `;
    return NextResponse.json(products);
  } catch (error) {
    console.error('Erro ao buscar produtos:', error);
    return NextResponse.json({ error: 'Erro ao carregar catálogo.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      category,
      description,
      cost_price,
      sale_price,
      promo_price,
      supplier_id,
      images,
      variations,
    } = body;

    const slug = `${name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const [newProduct] = await sql`
      INSERT INTO products (
        name, slug, category, description, cost_price, sale_price, promo_price, supplier_id
      ) VALUES (
        ${name}, ${slug}, ${category}, ${description},
        ${Number(cost_price)}, ${Number(sale_price)},
        ${promo_price ? Number(promo_price) : null},
        ${supplier_id ? Number(supplier_id) : null}
      )
      RETURNING id
    `;

    const productId = newProduct.id;

    // Salva imagens do carrossel
    if (Array.isArray(images)) {
      for (let i = 0; i < images.length; i++) {
        await sql`
          INSERT INTO product_images (product_id, image_url, display_order)
          VALUES (${productId}, ${images[i]}, ${i})
        `;
      }
    }

    // Salva variações com estoque individual
    if (Array.isArray(variations)) {
      for (const v of variations) {
        await sql`
          INSERT INTO product_variations (
            product_id, variation_name, sku, stock_quantity, min_stock_alert, extra_price
          ) VALUES (
            ${productId}, ${v.variation_name}, ${v.sku || null},
            ${Number(v.stock_quantity || 0)}, ${Number(v.min_stock_alert || 3)},
            ${Number(v.extra_price || 0)}
          )
        `;
      }
    }

    return NextResponse.json({ id: productId, message: 'Produto cadastrado com sucesso!' }, { status: 201 });
  } catch (error) {
    console.error('Erro ao criar produto:', error);
    return NextResponse.json({ error: 'Erro ao cadastrar produto.' }, { status: 500 });
  }
}