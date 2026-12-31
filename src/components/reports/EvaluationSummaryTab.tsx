import { useEffect, useMemo, useState } from 'react';
import { Loader2, FileSpreadsheet, Search, Users, ChevronLeft, ChevronRight } from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../lib/supabase';
import { useCompany } from '../../contexts/CompanyContext';
import { useAuth } from '../../contexts/AuthContext';

type FinalEvalRef = { id: string; employee_id: string; created_at: string; evalDate: string | null };

type RawData = {
  employees: any[];
  reviewRecords: { employee_id: string; year: number | null }[];
  adminDefRecords: { employee_id: string; year: number | null }[];
  opDefRecords: { employee_id: string; year: number | null }[];
  finalEvals: FinalEvalRef[];
  goalsByEval: Map<string, number[]>;
  compByEval: Map<string, number[]>;
};

type SummaryRow = {
  employeeId: string;
  fullName: string;
  hireDate: string;
  position: string;
  department: string;
  employeeType: 'administrativo' | 'operativo' | '';
  goalsDefined: boolean;
  reviewDone: boolean;
  finalDone: boolean;
  avgGoals: string;
  avgCompetencies: string;
  totalScore: string;
  criterion: string;
};

const TYPE_LABELS: Record<string, string> = {
  administrativo: 'Administrativo',
  operativo: 'Operativo',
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

const yearOf = (dateValue: string | null | undefined) =>
  dateValue ? new Date(dateValue).getFullYear() : null;

export function EvaluationSummaryTab() {
  const { activeCompany, allCompanies } = useCompany();
  const { systemUser } = useAuth();
  const [data, setData] = useState<RawData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 25;

  useEffect(() => { loadData(); }, [activeCompany?.id, allCompanies.length, systemUser?.role]);

  const loadData = async () => {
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
        supabase.from('june_reviews').select('employee_id, status, review_date, created_at').eq('status', 'completed'),
        supabase.from('goal_definitions').select('employee_id, created_at'),
        supabase.from('operative_goal_definitions').select('employee_id, created_at'),
        supabase.from('final_administrative_evaluations').select('id, employee_id, created_at, evaluation_date').eq('workflow_status', 'completed'),
        supabase.from('operative_evaluations').select('id, employee_id, created_at, review_date').eq('workflow_status', 'completed'),
      ]);

      for (const res of [empRes, reviewsRes, adminDefsRes, opDefsRes, adminFinalRes, opFinalRes]) {
        if (res.error) throw res.error;
      }

      const finalEvals: FinalEvalRef[] = [
        ...(((adminFinalRes.data as any[]) || []).map((f) => ({
          id: f.id, employee_id: f.employee_id, created_at: f.created_at,
          evalDate: f.evaluation_date || (f.created_at ? f.created_at.slice(0, 10) : null),
        }))),
        ...(((opFinalRes.data as any[]) || []).map((f) => ({
          id: f.id, employee_id: f.employee_id, created_at: f.created_at,
          evalDate: f.review_date || (f.created_at ? f.created_at.slice(0, 10) : null),
        }))),
      ];

      const evalIds = Array.from(new Set(finalEvals.map((e) => e.id)));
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

      setData({
        employees: (empRes.data as any[]) || [],
        reviewRecords: (((reviewsRes.data as any[]) || [])).map((r) => ({
          employee_id: r.employee_id,
          year: yearOf(r.review_date) ?? yearOf(r.created_at),
        })),
        adminDefRecords: (((adminDefsRes.data as any[]) || [])).map((d) => ({ employee_id: d.employee_id, year: yearOf(d.created_at) })),
        opDefRecords: (((opDefsRes.data as any[]) || [])).map((d) => ({ employee_id: d.employee_id, year: yearOf(d.created_at) })),
        finalEvals,
        goalsByEval,
        compByEval,
      });
    } catch (err) {
      console.error('Error loading evaluation summary:', err);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const availableYears = useMemo(() => {
    if (!data) return [];
    const years = new Set<number>();
    for (const r of data.reviewRecords) if (r.year) years.add(r.year);
    for (const r of data.adminDefRecords) if (r.year) years.add(r.year);
    for (const r of data.opDefRecords) if (r.year) years.add(r.year);
    for (const f of data.finalEvals) { const y = yearOf(f.evalDate); if (y) years.add(y); }
    return Array.from(years).sort((a, b) => b - a);
  }, [data]);

  const rows: SummaryRow[] = useMemo(() => {
    if (!data) return [];
    const selectedYear = yearFilter ? Number(yearFilter) : null;

    const hasRecord = (records: { employee_id: string; year: number | null }[], employeeId: string) =>
      records.some((r) => r.employee_id === employeeId && (selectedYear === null || r.year === selectedYear));

    // Latest completed final evaluation per employee, restricted to the selected year when set
    const latestEval = new Map<string, FinalEvalRef>();
    for (const evalRow of data.finalEvals) {
      if (selectedYear !== null && yearOf(evalRow.evalDate) !== selectedYear) continue;
      const current = latestEval.get(evalRow.employee_id);
      if (!current || new Date(evalRow.created_at) > new Date(current.created_at)) {
        latestEval.set(evalRow.employee_id, evalRow);
      }
    }

    return data.employees.map((e) => {
      const evalRef = latestEval.get(e.id);
      const finalDone = Boolean(evalRef);
      const goalScores = evalRef ? (data.goalsByEval.get(evalRef.id) || []) : [];
      const compScores = evalRef ? (data.compByEval.get(evalRef.id) || []) : [];
      const avgGoals = goalScores.length ? goalScores.reduce((a, b) => a + b, 0) / goalScores.length : null;
      const avgComp = compScores.length ? compScores.reduce((a, b) => a + b, 0) / compScores.length : null;
      const total = avgGoals != null && avgComp != null ? (avgGoals * 0.6) + (avgComp * 0.4) : null;

      return {
        employeeId: e.id,
        fullName: `${e.first_name || ''} ${e.last_name || ''}`.trim(),
        hireDate: e.hire_date || '',
        position: e.position || '',
        department: e.departments?.name || '',
        employeeType: (e.employee_type || '') as SummaryRow['employeeType'],
        goalsDefined: hasRecord(e.employee_type === 'operativo' ? data.opDefRecords : data.adminDefRecords, e.id),
        reviewDone: hasRecord(data.reviewRecords, e.id),
        finalDone,
        avgGoals: avgGoals != null ? avgGoals.toFixed(1) : '—',
        avgCompetencies: avgComp != null ? avgComp.toFixed(1) : '—',
        totalScore: total != null ? total.toFixed(1) : '—',
        criterion: total != null ? criterionLabel(Math.round(total)) : '—',
      };
    });
  }, [data, yearFilter]);

  const filteredRows = useMemo(() => rows.filter((r) => {
    const matchSearch = !search ||
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      r.position.toLowerCase().includes(search.toLowerCase());
    const matchType = !typeFilter || r.employeeType === typeFilter;
    return matchSearch && matchType;
  }), [rows, search, typeFilter]);

  useEffect(() => { setPage(1); }, [search, typeFilter, yearFilter, data]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const goToPage = (p: number) => setPage(Math.min(Math.max(1, p), totalPages));

  const handleExportExcel = () => {
    setExporting(true);
    try {
      const headers = [
        'Nombre del colaborador',
        'Fecha de Ingreso',
        'Posición del Colaborador',
        'Departamento',
        'Tipo de Empleado',
        'Definición de metas',
        'Revisión de Metas',
        'Evaluación Final',
        'Promedio de calificación evaluación de metas',
        'Promedio de calificación evaluación de competencias conductuales y habilidades técnicas',
        'Promedio de desempeño total',
        'Criterio de la escala de cumplimiento',
      ];
      const aoa: (string | number)[][] = [headers];
      for (const r of filteredRows) {
        aoa.push([
          r.fullName,
          fmtDate(r.hireDate),
          r.position,
          r.department,
          TYPE_LABELS[r.employeeType] || r.employeeType,
          yesNo(r.goalsDefined),
          yesNo(r.reviewDone),
          yesNo(r.finalDone),
          r.avgGoals,
          r.avgCompetencies,
          r.totalScore,
          r.criterion,
        ]);
      }
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [
        { wch: 30 }, { wch: 14 }, { wch: 28 }, { wch: 20 }, { wch: 14 },
        { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 22 },
        { wch: 16 }, { wch: 30 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Resumen Evaluaciones');
      XLSX.writeFile(wb, `resumen_evaluaciones_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos los tipos</option>
          <option value="administrativo">Administrativo</option>
          <option value="operativo">Operativo</option>
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos los años</option>
          {availableYears.map((year) => (
            <option key={year} value={String(year)}>{year}</option>
          ))}
        </select>
        <button
          onClick={loadData}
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
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 border-b border-slate-200 shadow-sm">
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Nombre del colaborador</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Fecha de Ingreso</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Posicion</th>
                  <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Departamento</th>
                  <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Tipo</th>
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
                {pageRows.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-slate-800">{r.fullName}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{fmtDate(r.hireDate)}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.position || '—'}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.department || '—'}</td>
                    <td className="px-4 py-3 text-center text-sm text-slate-600">{TYPE_LABELS[r.employeeType] || r.employeeType || '—'}</td>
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

      {!loading && filteredRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-2">
          <p className="text-xs text-slate-500">
            Mostrando {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredRows.length)} de {filteredRows.length} empleados
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
              .map((p, idx, arr) => (
                <span key={p} className="flex items-center">
                  {idx > 0 && arr[idx - 1] !== p - 1 && <span className="px-1 text-slate-400">…</span>}
                  <button
                    onClick={() => goToPage(p)}
                    className={`w-8 h-8 text-sm rounded-lg transition ${
                      p === currentPage
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                </span>
              ))}
            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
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
