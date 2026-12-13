import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getFindingsArtifacts } from '@/lib/phase2-findings-service';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const model = (url.searchParams.get('model') || '').toUpperCase();
  if (!['H1','H2','H3'].includes(model)) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_MODEL', message: 'model must be one of H1, H2, or H3' } },
      { status: 400 }
    );
  }

  try {
    const artifacts = await getFindingsArtifacts();
    // Add detailed coefficients debug info to help trace source end-to-end
    let coefDebug = null;
    try {
      // dynamic import to avoid circular runtime issues
      const svc = await import('@/lib/phase2-findings-service');
      if (svc && typeof svc.getCoefficientsDebug === 'function') {
        coefDebug = await svc.getCoefficientsDebug(model as 'H1'|'H2'|'H3');
      }
    } catch (e) {
      // ignore debug errors
    }
    // Emit server-side debug logs only when LOG_LEVEL === 'debug' in development
    if (process.env.NODE_ENV === 'development' && process.env.LOG_LEVEL === 'debug' && coefDebug) {
      console.log('[Phase2 Drawer Debug] coefficient table =', coefDebug.tableName);
      console.log('[Phase2 Drawer Debug] expected source file =', coefDebug.sourceFile);
      console.log('[Phase2 Drawer Debug] schema =', coefDebug.schema);
      console.log('[Phase2 Drawer Debug] first 5 rows =', coefDebug.firstRows);
      console.log('[Phase2 Drawer Debug] selected hypothesis =', model);
      console.log('[Phase2 Drawer Debug] selected coefficient column =', coefDebug.selectedColumn);
      console.log('[Phase2 Drawer Debug] ordered query rows =', coefDebug.orderedQueryRows);
      console.log('[Phase2 Drawer Debug] transformed payload =', coefDebug.transformed);
    }
    // Map H1->target predictor mapping
    const map: Record<string, { predictor: string; target: string }> = {
      H1: { predictor: 'early_growth_slope', target: 'sustained_growth' },
      H2: { predictor: 'early_scale', target: 'Y_total_impact' },
      H3: { predictor: 'early_quality_z', target: 'Y_avg_quality' },
    };
    const cfg = map[model];

    // Filter coefficient table to predictors of interest (show full table but only rows for known predictors)
    const coefTable = artifacts.coefRows;

    // Performance rows relevant to model's perfTarget mapping
    const perf = artifacts.perfRows.filter((r) => {
      if (model === 'H1') return r.target === 'Survival';
      if (model === 'H2') return r.target === 'Impact';
      return r.target === 'Quality';
    });

    return NextResponse.json({ success: true, data: { coefTable, perf, predictor: cfg.predictor, target: cfg.target, coefDebug } });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: { code: 'FAILED_LOADING_ARTIFACTS', message: 'Failed loading Phase 2 analysis artifacts' } },
      { status: 500 }
    );
  }
}
