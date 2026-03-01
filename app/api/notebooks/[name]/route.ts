import { NextResponse } from 'next/server';
import { readNotebook } from '@/lib/notebook-service';

export async function GET(request: Request, { params }: { params: { name: string } }) {
  const name = params.name;
  const raw = await readNotebook(name);
  if (!raw) return NextResponse.json({ success: false, error: 'Not found or unreadable' }, { status: 404 });

  const url = new URL(request.url);
  const rawParam = url.searchParams.get('raw');
  if (rawParam === '1') {
    // return as attachment-like response
    return new NextResponse(JSON.stringify(raw), {
      status: 200,
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }

  // Return parsed notebook JSON for viewing
  return NextResponse.json({ success: true, data: raw });
}
