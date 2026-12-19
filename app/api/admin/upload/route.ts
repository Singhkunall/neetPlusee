import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/admin';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Invalid multipart form data.' }, { status: 400 });
  }

  const file = formData.get('file');
  const folderRaw = String(formData.get('folder') ?? 'general').replace(/[^a-z0-9-_]/gi, '');
  const folder = folderRaw || 'general';

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload PNG, JPG, WebP, or SVG.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File exceeds 5 MB limit.' }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-z0-9._-]/gi, '_').toLowerCase();
  const storagePath = `${folder}/${Date.now()}-${safeName}`;
  const buffer = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from('ncert-diagrams')
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 400 });
  }

  const { data: urlData } = supabase.storage.from('ncert-diagrams').getPublicUrl(storagePath);

  return NextResponse.json({
    path: storagePath,
    publicUrl: urlData.publicUrl,
  });
}
