import { NextResponse } from 'next/server';
import { readNotebook, notebookIdToPath } from '@/lib/notebook-service';

/**
 * GET /api/notebooks/[id]         — returns parsed notebook JSON
 * GET /api/notebooks/[id]?raw=1   — returns raw .ipynb bytes as download
 *
 * [id] is a base64url-encoded relative path produced by notebookPathToId.
 */
export async function GET(request: Request, { params }: { params: { name: string } }) {
  const id = params.name;

  // Validate the id decodes to a sensible path before reading
  const relPath = notebookIdToPath(id);
  if (!relPath || !relPath.endsWith('.ipynb')) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_NOTEBOOK_ID', message: 'Invalid notebook id' } },
      { status: 400 }
    );
  }

  const raw = await readNotebook(id);
  if (!raw) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Notebook not found or unreadable' } },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  if (url.searchParams.get('raw') === '1') {
    const fileName = relPath.split('/').pop() ?? 'notebook.ipynb';
    return new NextResponse(JSON.stringify(raw, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  }

  return NextResponse.json({ success: true, data: raw });
}
