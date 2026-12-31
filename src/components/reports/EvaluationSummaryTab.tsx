import { useEffect, useState } from 'react';
import { Loader2, FileSpreadsheet, Search, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCompany } from '../../contexts/CompanyContext';
import { useAuth } from '../../contexts/AuthContext';

type SummaryRow = {
  employeeId: string;
  fullName: string;
  hireDate: string;
  position: string;
  department: string;
  goalsDefined: boolean;
  reviewDone: boolean;
  finalDone: boolean;
  avgGoals: string;
  avgCompetencies: string;
  totalScore: string;
  criterion: string;
};

const criterionLabel = (score: number): string => {
  if (score === 10) return 'Excede Expectativas';
  if (score >= 8) return 'Cumple Expectativas';
  if (score >= 6) return 'Desempeño a Mejorar';
  return 'Debajo de Expectativas';
};

const yesNo = (value: boolean) => (value ? 'Si' : 'No');

const fmtDate = (value: string) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString('es-HN') : '—';

export function EvaluationSummaryTab() {
  const { activeCompany, allCompanies } = useCompany();
  const { systemUser } = useAuth();
  const [rows, setRows] = useState<SummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { loadSummary(); }, [activeCompany?.id, allCompanies.length, systemUser?.role]);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const isRrhh = systemUser?.role === 'rrhh';
      const companyIds = isRrhh && allCompanies.length > 1
        ? allCompanies.map((c) => c.id)
        : activeCompany ? [activeCompany.id] : [];

      let employeeQuery = supabase
        .from('employees')
        .select('id, first_name, last_name, position, hire_date, employee_type, departments(name)')
        .eq('status', 'active')
        .order('first_name');
      if (companyIds.length > 0) employeeQuery = employeeQuery.in('company_id', companyIds);

      const [empRes, reviewsRes, adminDefsRes, opDefsRes, adminFinalRes, opFinalRes] = await Promise.all([
        employeeQuery,
        supabase.from('june_reviews').select('employee_id, status').eq('status', 'completed'),
        supabase.from('goal_definitions').select('employee_id'),
        supabase.from('operative_goal_definitions').select('employee_id'),
        supabase.from('final_administrative_evaluations').select('id, employee_id, created_at').eq('workflow_status', 'completed'),
        supabase.from('operative_evaluations').select('id, employee_id, created_at').eq('workflow_status', 'completed'),
      ]);

      for (const res of [empRes, reviewsRes, adminDefsRes, opDefsRes, adminFinalRes, opFinalRes]) {
        if (res.error) throw res.error;
      }

      const employees = (empRes.data as any[]) || [];
      const reviewEmployeeIds = new Set((((reviewsRes.data as any[]) || []).map((r) => r.employee_id)));
      const adminDefIds = new Set((((adminDefsRes.data as any[]) || []).map((d) => d.employee_id)));
      const opDefIds = new Set((((opDefsRes.data as any[]) || []).map((d) => d.employee_id)));

      const finalEvals = [
        ...(((adminFinalRes.data as any[]) || []) as { id: string; employee_id: string; created_at: string }[]),
        ...(((opFinalRes.data as any[]) || []) as { id: string; employee_id: string; created_at: string }[]),
      ];

      // Latest completed final evaluation per employee (by creation date)
      const latestEval = new Map<string, { id: string; created_at: string }>();
      for (const evalRow of finalEvals) {
        const current = latestEval.get(evalRow.employee_id);
        if (!current || new Date(evalRow.created_at) > new Date(current.created_at)) {
          latestEval.set(evalRow.employee_id, evalRow);
        }
      }
      const evalIds = Array.from(new Set(Array.from(latestEval.values()).map((e) => e.id)));

      const [adminGoalsRes, opGoalsRes, adminCompRes, opCompRes] = await Promise.all([
        evalIds.length ? supabase.from('final_evaluation_individual_goals').select('evaluation_id, numeric_score').in('evaluation_id', evalIds) : Promise.resolve({ data: [], error: null } as any),
        evalIds.length ? supabase.from('operative_evaluation_goals').select('evaluation_id, numeric_score').in('evaluation_id', evalIds) : Promise.resolve({ data: [], error: null } as any),
        evalIds.length ? supabase.from('final_evaluation_competencies').select('evaluation_id, numeric_score').in('evaluation_id', evalIds) : Promise.resolve({ data: [], error: null } as any),
        evalIds.length ? supabase.from('operative_final_evaluation_competencies').select('evaluation_id, numeric_score').in('evaluation_id', evalIds) : Promise.resolve({ data: [], error: null } as any),
      ]);
      for (const res of [adminGoalsRes, opGoalsRes, adminCompRes, opCompRes]) {
        if (res.error) throw res.error;
      }

      const goalsByEval = new Map<string, number[]>();
      for (const row of [...(((adminGoalsRes.data as any[]) || [])), ...(((opGoalsRes.data as any[]) || []))]) {
        if (row.numeric_score == null) continue;
        const list = goalsByEval.get(row.evaluation_id) || [];
        list.push(Number(row.numeric_score));
        goalsByEval.set(row.evaluation_id, list);
      }
      const compByEval = new Map<string, number[]>();
      for (const row of [...(((adminCompRes.data as any[]) || [])), ...(((opCompRes.data as any[]) || []))]) {
        if (row.numeric_score == null) continue;
        const list = compByEval.get(row.evaluation_id) || [];
        list.push(Number(row.numeric_score));
        compByEval.set(row.evaluation_id, list);
      }

      const summaryRows: SummaryRow[] = employees.map((e) => {
        const evalId = latestEval.get(e.id)?.id;
        const finalDone = Boolean(evalId);
        const goalScores = evalId ? (goalsByEval.get(evalId) || []) : [];
        const compScores = evalId ? (compByEval.get(evalId) || []) : [];
        const avgGoals = goalScores.length ? goalScores.reduce((a, b) => a + b, 0) / goalScores.length : null;
        const avgComp = compScores.length ? compScores.reduce((a, b) => a + b, 0) / compScores.length : null;
        const total = avgGoals != null && avgComp != null ? (avgGoals * 0.6) + (avgComp * 0.4) : null;

        return {
          employeeId: e.id,
          fullName: `${e.first_name || ''} ${e.last_name || ''}`.trim(),
          hireDate: e.hire_date || '',
          position: e.position || '',
          department: e.departments?.name || '',
          goalsDefined: e.employee_type === 'operativo' ? opDefIds.has(e.id) : adminDefIds.has(e.id),
          reviewDone: reviewEmployeeIds.has(e.id),
          finalDone,
          avgGoals: avgGoals != null ? avgGoals.toFixed(1) : '—',
          avgCompetencies: avgComp != null ? avgComp.toFixed(1) : '—',
          totalScore: total != null ? total.toFixed(1) : '—',
          criterion: total != null ? criterionLabel(Math.round(total)) : '—',
        };
      });

      setRows(summaryRows);
    } catch (err) {
      console.error('Error loading evaluation summary:', err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = rows.filter((r) => {
    const match = !search ||
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      r.position.toLowerCase().includes(search.toLowerCase());
    return match;
  });

  const handleExportExcel = () => {
    setExporting(true);
    try {
      const headers = [
        'Nombre del colaborador',
        'Fecha de Ingreso',
        'Posicion del Colaborador',
        'Departamento',
        'Definicion de metas',
        'Revision de Metas',
        'Evaluacion Final',
        'Promedio de calificacion evaluacion de metas',
        'Promedio de calificacion evaluacion de competencias conductuales y habilidades tecnicas',
        'Promedio de desempeno total',
        'Criterio de la escala de cumplimiento',
      ];
      const csvRows = [headers.join(',')];
      for (const r of filteredRows) {
        const values = [
          r.fullName,
          fmtDate(r.hireDate),
          r.position,
          r.department,
          yesNo(r.goalsDefined),
          yesNo(r.reviewDone),
          yesNo(r.finalDone),
          r.avgGoals,
          r.avgCompetencies,
          r.totalScore,
          r.criterion,
        ];
        csvRows.push(values.map((v) => {
          const s = String(v);
          return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
        }).join(','));
      }
      const csv = '\uFEFF' + csvRows.join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `resumen_evaluaciones_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nombre o puesto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
          />
        </div>
        <button
          onClick={loadSummary}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition text-sm font-medium shadow-sm disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
          Actualizar
        </button>
        <button
          onClick={handleExportExcel}
          disabled={exporting || filteredRows.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition text-sm font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
          Exportar Excel
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16">
            <Users className="w-10 h-10 text-slate-300" />
            <p className="text-sm text-slate-400">No se encontraron empleados.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Nombre del colaborador</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Fecha de Ingreso</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Posicion</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Departamento</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Def. Metas</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Rev. Metas</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Eval. Final</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Prom. Metas</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Prom. Competencias</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Prom. Total</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Criterio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredRows.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-slate-800">{r.fullName}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{fmtDate(r.hireDate)}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.position || '—'}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.department || '—'}</td>
                    <td className="px-4 py-3 text-center"><YesNoBadge value={r.goalsDefined} /></td>
                    <td className="px-4 py-3 text-center"><YesNoBadge value={r.reviewDone} /></td>
                    <td className="px-4 py-3 text-center"><YesNoBadge value={r.finalDone} /></td>
                    <td className="px-4 py-3 text-center text-sm font-semibold text-slate-700">{r.avgGoals}</td>
                    <td className="px-4 py-3 text-center text-sm font-semibold text-slate-700">{r.avgCompetencies}</td>
                    <td className="px-4 py-3 text-center text-sm font-bold text-slate-800">{r.totalScore}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.criterion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {filteredRows.length > 0 && (
        <p className="text-xs text-slate-400 text-center">
          Mostrando {filteredRows.length} de {rows.length} empleados
        </p>
      )}
    </div>
  );
}

function YesNoBadge({ value }: { value: boolean }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
      value ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
    }`}>
      {yesNo(value)}
    </span>
  );
}
