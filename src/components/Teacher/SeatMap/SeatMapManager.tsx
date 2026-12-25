import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  Save,
  Printer,
  Shuffle,
  Users,
  Pin,
  PinOff,
  Trash2,
  RotateCcw,
  ArrowUpDown,
  Search,
  CheckCircle2,
  AlertCircle,
  Plus,
  X,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { usePreferences } from '../../../context/PreferencesContext';
import { AcademicMarkEntry, ClassGroup, SeatPlan, SeatPlanMode, StudentProfile } from '../../../types';
import {
  arrangeByRollOrder,
  arrangeExamShuffle,
  arrangeFrontRowSupport,
  arrangeSmartBuddyPairing,
  benchLabel,
  clearUnlockedSeats,
  EnrichedSeatStudent,
  isGapSeat,
  parseRollOrder,
  SeatAssignmentMap,
  seatKey,
} from './seatMapEngine';

export const SeatMapManager: React.FC = () => {
  const { teacher } = useAuth();
  const { language } = usePreferences();
  const isHi = language === 'hi';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [marks, setMarks] = useState<AcademicMarkEntry[]>([]);
  const [savedPlans, setSavedPlans] = useState<SeatPlan[]>([]);

  // Active plan editor state
  const [activePlanId, setActivePlanId] = useState<string>('');
  const [planTitle, setPlanTitle] = useState<string>('');
  const [roomName, setRoomName] = useState<string>('Room 101');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('All Sections');
  const [mode, setMode] = useState<SeatPlanMode>('regular');
  const [rows, setRows] = useState<number>(4);
  const [cols, setCols] = useState<number>(3);
  const [seatsPerBench, setSeatsPerBench] = useState<1 | 2 | 3>(2);
  const [examAlternateGap, setExamAlternateGap] = useState<boolean>(false);
  const [assignments, setAssignments] = useState<SeatAssignmentMap>({});

  // View helpers
  const [backView, setBackView] = useState(false);
  const [showInsights, setShowInsights] = useState(true);
  const [rosterSearch, setRosterSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedSeatKey, setSelectedSeatKey] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<{ studentId: string; fromSeat?: string } | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const flash = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => {
      setStatusMsg((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [clsData, stuData, markData, planData] = await Promise.all([
          api.teacher.getClasses().catch(() => [] as ClassGroup[]),
          api.teacher.getStudents().catch(() => [] as StudentProfile[]),
          api.teacher.getMarks().catch(() => [] as AcademicMarkEntry[]),
          api.teacher.getSeatPlans().catch(() => ({ plans: [] as SeatPlan[] })),
        ]);
        if (!active) return;

        const safeClasses = Array.isArray(clsData) ? clsData : [];
        const safeStudents = Array.isArray(stuData) ? stuData : [];
        const safeMarks = Array.isArray(markData) ? markData : [];
        const safePlans = Array.isArray(planData?.plans) ? planData.plans : [];

        setClasses(safeClasses);
        setStudents(safeStudents);
        setMarks(safeMarks);
        setSavedPlans(safePlans);

        if (safePlans.length > 0) {
          applyPlanToEditor(safePlans[0]);
        } else {
          const firstClass =
            safeClasses[0]?.name || safeStudents[0]?.class_name || 'Class 10';
          setSelectedClass(firstClass);
          setSelectedSection('All Sections');
          setPlanTitle(`${firstClass} Seating Plan`);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const applyPlanToEditor = (plan: SeatPlan) => {
    setActivePlanId(plan.id);
    setPlanTitle(plan.title || `${plan.class_name} Seating Plan`);
    setRoomName(plan.room_name || 'Room 101');
    setSelectedClass(plan.class_name);
    setSelectedSection(plan.section || 'All Sections');
    setMode(plan.mode === 'exam' ? 'exam' : 'regular');
    setRows(plan.rows || 4);
    setCols(plan.cols || 3);
    setSeatsPerBench(plan.seats_per_bench === 1 ? 1 : plan.seats_per_bench === 3 ? 3 : 2);
    setExamAlternateGap(Boolean(plan.exam_alternate_gap));
    setAssignments(plan.assignments ? { ...plan.assignments } : {});
    setSelectedStudentId(null);
    setSelectedSeatKey(null);
    setDirty(false);
  };

  // Class & section choices
  const classOptions = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => c.name && set.add(c.name));
    students.forEach((s) => s.class_name && set.add(s.class_name));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [classes, students]);

  const sectionOptions = useMemo(() => {
    const set = new Set<string>(['All Sections']);
    classes
      .filter((c) => !selectedClass || c.name === selectedClass)
      .forEach((c) => {
        if (c.section) set.add(c.section);
        c.sections?.forEach((sec) => sec && set.add(sec));
      });
    students
      .filter((s) => !selectedClass || s.class_name === selectedClass)
      .forEach((s) => s.section && set.add(s.section));
    return Array.from(set);
  }, [classes, students, selectedClass]);

  // Enrich students with real avg marks %
  const enrichedStudents = useMemo<EnrichedSeatStudent[]>(() => {
    const marksByStudent = new Map<string, { got: number; max: number }>();
    marks.forEach((m) => {
      const prev = marksByStudent.get(m.student_id) || { got: 0, max: 0 };
      prev.got += Number(m.marks_obtained) || 0;
      prev.max += Number(m.max_marks) || 0;
      marksByStudent.set(m.student_id, prev);
    });

    return students
      .filter((s) => {
        if (!selectedClass) return true;
        if (s.class_name !== selectedClass) return false;
        if (selectedSection && selectedSection !== 'All Sections') {
          return (s.section || '') === selectedSection;
        }
        return true;
      })
      .map((s) => {
        const totals = marksByStudent.get(s.id);
        const avgPercent = totals && totals.max > 0 ? Math.round((totals.got / totals.max) * 100) : null;
        const supportScore = avgPercent !== null ? avgPercent : 55;
        return { ...s, avgPercent, attendanceRate: null, supportScore };
      })
      .sort((a, b) => {
        const rDiff = parseRollOrder(a.roll_number) - parseRollOrder(b.roll_number);
        if (rDiff !== 0) return rDiff;
        return a.name.localeCompare(b.name);
      });
  }, [students, marks, selectedClass, selectedSection]);

  const studentById = useMemo(() => {
    const map = new Map<string, EnrichedSeatStudent>();
    enrichedStudents.forEach((s) => map.set(s.id, s));
    // Also fallback to any student in school in case a plan references across sections
    students.forEach((s) => {
      if (!map.has(s.id)) {
        map.set(s.id, { ...s, avgPercent: null, attendanceRate: null, supportScore: 55 });
      }
    });
    return map;
  }, [enrichedStudents, students]);

  const seatedStudentIds = useMemo(() => {
    const set = new Set<string>();
    (Object.values(assignments) as Array<{ student_id?: string }>).forEach((slot) => {
      if (slot?.student_id) set.add(slot.student_id);
    });
    return set;
  }, [assignments]);

  const unassignedStudents = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return enrichedStudents.filter((s) => {
      if (seatedStudentIds.has(s.id)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.roll_number || '').toLowerCase().includes(q) ||
        (s.student_id || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedStudents, seatedStudentIds, rosterSearch]);

  const totalCapacity = useMemo(() => {
    let count = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (let s = 0; s < seatsPerBench; s++) {
          if (!isGapSeat(r, c, s, seatsPerBench, mode === 'exam' && examAlternateGap)) {
            count++;
          }
        }
      }
    }
    return count;
  }, [rows, cols, seatsPerBench, mode, examAlternateGap]);

  const seatedCount = useMemo(
    () => Object.keys(assignments).filter((k) => assignments[k]?.student_id).length,
    [assignments]
  );

  // Place or swap helper
  const placeOrSwapStudent = (studentId: string, targetKey: string, fromSeat?: string) => {
    setAssignments((prev) => {
      const next: SeatAssignmentMap = { ...prev };
      const existingAtTarget = next[targetKey];

      // Prevent dropping onto locked seat
      if (existingAtTarget?.locked) {
        flash('error', isHi ? 'यह सीट लॉक है। पहले अनलॉक करें।' : 'This seat is locked. Unlock it first.');
        return prev;
      }

      // Remove student from previous seat if seated elsewhere
      let sourceKey = fromSeat;
      if (!sourceKey) {
        for (const [k, v] of Object.entries(next)) {
          if (v?.student_id === studentId) {
            sourceKey = k;
            break;
          }
        }
      }
      if (sourceKey && sourceKey === targetKey) return prev;
      if (sourceKey && next[sourceKey]?.locked) {
        flash('error', isHi ? 'लॉक सीट से छात्र को हटाने के लिए पहले अनलॉक करें।' : 'Unlock the source seat before moving.');
        return prev;
      }

      if (sourceKey) {
        if (existingAtTarget?.student_id) {
          next[sourceKey] = { student_id: existingAtTarget.student_id, locked: false };
        } else {
          delete next[sourceKey];
        }
      }

      next[targetKey] = { student_id: studentId, locked: false };
      setDirty(true);
      return next;
    });
    setSelectedStudentId(null);
    setSelectedSeatKey(null);
  };

  const removeFromSeat = (key: string) => {
    setAssignments((prev) => {
      const next = { ...prev };
      delete next[key];
      setDirty(true);
      return next;
    });
    if (selectedSeatKey === key) setSelectedSeatKey(null);
  };

  const toggleLockSeat = (key: string) => {
    setAssignments((prev) => {
      const slot = prev[key];
      if (!slot) return prev;
      setDirty(true);
      return {
        ...prev,
        [key]: { ...slot, locked: !slot.locked },
      };
    });
  };

  const handleSeatClick = (targetKey: string) => {
    const slot = assignments[targetKey];
    if (selectedStudentId) {
      placeOrSwapStudent(selectedStudentId, targetKey);
      return;
    }
    if (selectedSeatKey) {
      if (selectedSeatKey === targetKey) {
        setSelectedSeatKey(null);
        return;
      }
      const sourceSlot = assignments[selectedSeatKey];
      if (sourceSlot?.student_id) {
        placeOrSwapStudent(sourceSlot.student_id, targetKey, selectedSeatKey);
      } else {
        setSelectedSeatKey(slot ? targetKey : null);
      }
      return;
    }
    if (slot?.student_id && !slot.locked) {
      setSelectedSeatKey(targetKey);
    }
  };

  // Smart Arrangement Handlers
  const applyRollOrder = (snake: boolean) => {
    const next = arrangeByRollOrder({
      students: enrichedStudents,
      current: assignments,
      rows,
      cols,
      seatsPerBench,
      examAlternateGap: mode === 'exam' && examAlternateGap,
      snake,
    });
    setAssignments(next);
    setDirty(true);
    flash(
      'success',
      snake
        ? isHi
          ? 'रोल नंबर ज़िग-ज़ैग क्रम में बैठाया गया।'
          : 'Arranged in snake roll-number order.'
        : isHi
        ? 'रोल नंबर क्रम में बैठाया गया।'
        : 'Arranged in roll-number order.'
    );
  };

  const applyExamShuffle = () => {
    const next = arrangeExamShuffle({
      students: enrichedStudents,
      current: assignments,
      rows,
      cols,
      seatsPerBench,
      examAlternateGap: mode === 'exam' && examAlternateGap,
    });
    setAssignments(next);
    setDirty(true);
    flash(
      'success',
      isHi
        ? 'परीक्षा के लिए रैंडम एंटी-चीट शफ़ल लागू हुआ (लॉक सीट सुरक्षित)।'
        : 'Exam shuffle applied (locked seats preserved).'
    );
  };

  const applyBuddyPairing = () => {
    const next = arrangeSmartBuddyPairing({
      students: enrichedStudents,
      current: assignments,
      rows,
      cols,
      seatsPerBench,
      examAlternateGap: mode === 'exam' && examAlternateGap,
    });
    setAssignments(next);
    setDirty(true);
    flash(
      'success',
      isHi
        ? 'स्मार्ट बडी पेयरिंग (हाई + सपोर्ट स्कोर मिक्स) लागू हुई।'
        : 'Smart buddy pairing applied using live marks.'
    );
  };

  const applyFrontSupport = () => {
    const next = arrangeFrontRowSupport({
      students: enrichedStudents,
      current: assignments,
      rows,
      cols,
      seatsPerBench,
      examAlternateGap: mode === 'exam' && examAlternateGap,
    });
    setAssignments(next);
    setDirty(true);
    flash(
      'success',
      isHi
        ? 'सपोर्ट की जरूरत वाले छात्र आगे की बेंच पर बैठाए गए।'
        : 'Students needing extra focus placed near the front.'
    );
  };

  const handleClearUnlocked = () => {
    setAssignments((prev) => clearUnlockedSeats(prev));
    setDirty(true);
    setSelectedSeatKey(null);
    setSelectedStudentId(null);
  };

  const handleNewPlan = () => {
    setActivePlanId('');
    const cls = selectedClass || classOptions[0] || 'Class 10';
    setSelectedClass(cls);
    setPlanTitle(`${cls} ${mode === 'exam' ? 'Exam' : 'Regular'} Plan`);
    setAssignments({});
    setSelectedSeatKey(null);
    setSelectedStudentId(null);
    setDirty(false);
  };

  const handleSavePlan = async () => {
    if (!planTitle.trim() || !selectedClass.trim()) {
      flash('error', isHi ? 'प्लान का नाम और क्लास चुनें।' : 'Please enter a plan title and select a class.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.teacher.saveSeatPlan({
        id: activePlanId || undefined,
        title: planTitle.trim(),
        room_name: roomName.trim() || 'Room 101',
        class_name: selectedClass,
        section: selectedSection || 'All Sections',
        mode,
        rows,
        cols,
        seats_per_bench: seatsPerBench,
        exam_alternate_gap: mode === 'exam' ? examAlternateGap : false,
        assignments,
      });
      const saved = res.plan as SeatPlan;
      setActivePlanId(saved.id);
      setSavedPlans((prev) => {
        const filtered = prev.filter((p) => p.id !== saved.id);
        return [saved, ...filtered];
      });
      setDirty(false);
      flash('success', isHi ? 'सीट प्लान सेव हो गया!' : 'Seat plan saved successfully.');
    } catch (err: any) {
      flash('error', err?.message || (isHi ? 'सीट प्लान सेव नहीं हो सका।' : 'Could not save seat plan.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    try {
      await api.teacher.deleteSeatPlan(id);
      setSavedPlans((prev) => prev.filter((p) => p.id !== id));
      if (activePlanId === id) {
        setActivePlanId('');
        setAssignments({});
        setDirty(false);
      }
      flash('success', isHi ? 'प्लान डिलीट कर दिया गया।' : 'Seat plan deleted.');
    } catch (err: any) {
      flash('error', err?.message || (isHi ? 'डिलीट नहीं हो सका।' : 'Could not delete plan.'));
    }
  };

  const rowIndices = useMemo(() => {
    const arr = Array.from({ length: rows }, (_, i) => i);
    return backView ? arr.reverse() : arr;
  }, [rows, backView]);

  const colIndices = useMemo(() => {
    const arr = Array.from({ length: cols }, (_, i) => i);
    return backView ? arr.reverse() : arr;
  }, [cols, backView]);

  const scoreTone = (avg: number | null) => {
    if (avg === null) return { text: 'text-slate-500', ring: 'border-slate-200', label: isHi ? 'नो मार्क्स' : 'No marks' };
    if (avg >= 75) return { text: 'text-emerald-700', ring: 'border-emerald-300/80', label: `${avg}%` };
    if (avg >= 50) return { text: 'text-sky-700', ring: 'border-sky-300/80', label: `${avg}%` };
    return { text: 'text-amber-700', ring: 'border-amber-300/90', label: `${avg}%` };
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        {isHi ? 'सीट मैप लोड हो रहा है...' : 'Loading classroom seat map...'}
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Header (Hidden in Print) */}
      <div className="print:hidden flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
            <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
            <span>{isHi ? 'स्मार्ट बेंच अरेंजर' : 'Smart Bench Arranger'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {seatedCount}/{totalCapacity} {isHi ? 'सीट भरीं' : 'seats filled'}
            </span>
            {dirty && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">{isHi ? 'असहेजे बदलाव' : 'Unsaved changes'}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isHi ? 'सीट मैप और बेंच प्लानर' : 'Seat Map & Bench Planner'}
          </h1>
          <p className="text-sm text-slate-600">
            {isHi
              ? 'ड्रैग-एंड-ड्रॉप या टैप करके छात्र बैठाएं, लॉक सीट पिन करें, और परीक्षा/क्लास के लिए 1 क्लिक में शफ़ल करें।'
              : 'Drag and drop or tap students to assign and swap seats, pin priority seats, or arrange automatically for class and exams.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleNewPlan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isHi ? 'नया प्लान' : 'New Plan'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {isHi ? 'प्रिंट / PDF' : 'Print Chart'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSavePlan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? (isHi ? 'सेव हो रहा...' : 'Saving...') : isHi ? 'प्लान सेव करें' : 'Save Plan'}
          </button>
        </div>
      </div>

      {/* Inline Feedback Toast */}
      {statusMsg && (
        <div
          className={`print:hidden flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium border ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Saved Plans Strip (Hidden in Print) */}
      {savedPlans.length > 0 && (
        <div className="print:hidden flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
            {isHi ? 'सेव्ड प्लान:' : 'Saved plans:'}
          </span>
          {savedPlans.map((plan) => {
            const active = plan.id === activePlanId;
            return (
              <div
                key={plan.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => applyPlanToEditor(plan)}
                  className="font-medium cursor-pointer"
                >
                  {plan.title}
                </button>
                <span className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  · {plan.mode === 'exam' ? 'Exam' : 'Class'}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeletePlan(plan.id)}
                  title={isHi ? 'प्लान हटाएं' : 'Delete plan'}
                  className={`ml-1 p-0.5 rounded hover:bg-rose-500/20 cursor-pointer ${
                    active ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-rose-600'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Room & Smart Arrangement Controls (Hidden in Print) */}
      <div className="print:hidden glass-card rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isHi ? 'प्लान का नाम' : 'Plan Title'}
            </label>
            <input
              type="text"
              value={planTitle}
              onChange={(e) => {
                setPlanTitle(e.target.value);
                setDirty(true);
              }}
              placeholder="Class 10A Regular"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isHi ? 'रूम / हॉल' : 'Room / Hall'}
            </label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => {
                setRoomName(e.target.value);
                setDirty(true);
              }}
              placeholder="Room 101"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isHi ? 'कक्षा' : 'Class'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection('All Sections');
                setDirty(true);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {classOptions.length === 0 && <option value="Class 10">Class 10</option>}
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isHi ? 'सेक्शन' : 'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => {
                setSelectedSection(e.target.value);
                setDirty(true);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {sectionOptions.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isHi ? 'मोड' : 'Mode'}
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('regular');
                  setDirty(true);
                }}
                className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'regular' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {isHi ? 'क्लास' : 'Class'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('exam');
                  setDirty(true);
                }}
                className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'exam' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {isHi ? 'परीक्षा' : 'Exam'}
              </button>
            </div>
          </div>
        </div>

        {/* Bench Geometry + Toggles Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span>{isHi ? 'पंक्तियाँ:' : 'Rows:'}</span>
              <select
                value={rows}
                onChange={(e) => {
                  setRows(Number(e.target.value));
                  setDirty(true);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
              >
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span>{isHi ? 'बेंच/पंक्ति:' : 'Benches/Row:'}</span>
              <select
                value={cols}
                onChange={(e) => {
                  setCols(Number(e.target.value));
                  setDirty(true);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span>{isHi ? 'सीट/बेंच:' : 'Seats/Bench:'}</span>
              <select
                value={seatsPerBench}
                onChange={(e) => {
                  setSeatsPerBench(Number(e.target.value) as 1 | 2 | 3);
                  setDirty(true);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
              >
                <option value={1}>1 (Single)</option>
                <option value={2}>2 (Double)</option>
                <option value={3}>3 (Triple)</option>
              </select>
            </label>

            {mode === 'exam' && (
              <label className="inline-flex items-center gap-1.5 text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={examAlternateGap}
                  onChange={(e) => {
                    setExamAlternateGap(e.target.checked);
                    setDirty(true);
                  }}
                  className="rounded border-slate-300 accent-indigo-600"
                />
                <span>{isHi ? 'खाली सीट गैप (एंटी-चीट)' : 'Alternate empty seat gap'}</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInsights((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                showInsights
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              {isHi ? 'मार्क्स संकेत' : 'Show Marks'}
            </button>
            <button
              type="button"
              onClick={() => setBackView((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {backView
                ? isHi
                  ? 'टीचर व्यू (बोर्ड ऊपर)'
                  : 'Board at Top'
                : isHi
                ? 'बैक व्यू'
                : 'Back View'}
            </button>
          </div>
        </div>

        {/* One-Click Smart Arranger Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200/70">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">
            {isHi ? 'स्मार्ट ऑटो-अरेंज:' : 'Auto-arrange:'}
          </span>
          <button
            type="button"
            onClick={() => applyRollOrder(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {isHi ? 'रोल नंबर क्रम' : 'Roll Order'}
          </button>
          <button
            type="button"
            onClick={() => applyRollOrder(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'ज़िग-ज़ैग रोल क्रम' : 'Snake Roll Order'}
          </button>
          <button
            type="button"
            onClick={applyExamShuffle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            {isHi ? 'एग्जाम शफ़ल' : 'Exam Shuffle'}
          </button>
          <button
            type="button"
            onClick={applyBuddyPairing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            {isHi ? 'स्मार्ट बडी पेयर' : 'Buddy Pair'}
          </button>
          <button
            type="button"
            onClick={applyFrontSupport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'फ्रंट-रो सपोर्ट' : 'Front-Row Support'}
          </button>
          <button
            type="button"
            onClick={handleClearUnlocked}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-medium whitespace-nowrap ml-auto cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isHi ? 'अनलॉक सीट खाली करें' : 'Clear Unlocked'}
          </button>
        </div>
      </div>

      {/* Main Split Layout: Roster Left (hidden on print) + Classroom Map Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Unassigned Roster */}
        <div className="print:hidden lg:col-span-3 glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900">
              {isHi ? 'खाली छात्र सूची' : 'Unassigned Roster'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {unassignedStudents.length}
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder={isHi ? 'नाम या रोल नंबर...' : 'Search name or roll...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {selectedStudentId && (
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 flex items-center justify-between gap-2">
              <span className="truncate font-medium">
                {isHi ? 'अब किसी भी खाली सीट पर क्लिक करें' : 'Tap any seat to place student'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="text-indigo-700 hover:underline shrink-0 cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
            </div>
          )}

          <div className="max-h-[460px] overflow-y-auto space-y-1.5 pr-1">
            {unassignedStudents.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {enrichedStudents.length === 0
                  ? isHi
                    ? 'इस क्लास में कोई छात्र नहीं है।'
                    : 'No students in this class yet.'
                  : isHi
                  ? 'सभी छात्र बैठाए जा चुके हैं!'
                  : 'All students are seated.'}
              </div>
            ) : (
              unassignedStudents.map((stu) => {
                const isSelected = selectedStudentId === stu.id;
                const tone = scoreTone(stu.avgPercent);
                return (
                  <div
                    key={stu.id}
                    draggable
                    onDragStart={() => setDragPayload({ studentId: stu.id })}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setDragOverKey(null);
                    }}
                    onClick={() => {
                      setSelectedSeatKey(null);
                      setSelectedStudentId(isSelected ? null : stu.id);
                    }}
                    className={`p-2.5 rounded-xl border cursor-grab active:cursor-grabbing transition-colors select-none ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{stu.name}</span>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          isSelected ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        #{stu.roll_number || '—'}
                      </span>
                    </div>
                    {showInsights && stu.avgPercent !== null && (
                      <div
                        className={`text-[10px] mt-0.5 font-mono tabular-nums ${
                          isSelected ? 'text-indigo-100' : tone.text
                        }`}
                      >
                        {isHi ? 'औसत अंक:' : 'Avg:'} {stu.avgPercent}%
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Classroom Seating Floor (Also Print Target) */}
        <div className="lg:col-span-9 print:col-span-12 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 print:border-0 print:p-0 space-y-5">
          {/* Print-only Header */}
          <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {teacher?.academy_name || teacher?.institution || 'Academiq'} — {planTitle || 'Seating Plan'}
                </h1>
                <p className="text-xs text-slate-700 mt-1">
                  Class: {selectedClass} · Section: {selectedSection} · Room: {roomName} · Mode:{' '}
                  {mode === 'exam' ? 'Exam Hall' : 'Regular Class'}
                </p>
              </div>
              <div className="text-right text-xs text-slate-700">
                <div>Date: {new Date().toLocaleDateString()}</div>
                <div>
                  Seated: {seatedCount} / {totalCapacity}
                </div>
              </div>
            </div>
          </div>

          {/* Blackboard / Teacher's Desk Banner (Top when normal view) */}
          {!backView && (
            <div className="rounded-xl bg-slate-900 text-white py-2.5 px-4 text-center">
              <div className="text-xs font-semibold tracking-wide">
                {isHi
                  ? `ब्लैकबोर्ड और शिक्षक डेस्क · ${roomName || 'Room 101'}`
                  : `Blackboard & Teacher's Desk · ${roomName || 'Room 101'}`}
              </div>
            </div>
          )}

          {/* Legend */}
          {showInsights && (
            <div className="print:hidden flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span>{isHi ? 'प्रदर्शन संकेत:' : 'Marks guide:'}</span>
              <span className="text-emerald-700 font-medium">● 75%+ {isHi ? 'मजबूत' : 'Strong'}</span>
              <span className="text-sky-700 font-medium">● 50–74% {isHi ? 'संतुलित' : 'Steady'}</span>
              <span className="text-amber-700 font-medium">● &lt;50% {isHi ? 'फोकस चाहिए' : 'Needs focus'}</span>
            </div>
          )}

          {/* Benches Grid */}
          <div className="overflow-x-auto pb-2">
            <div
              className="grid gap-4 min-w-[540px]"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {rowIndices.map((r) =>
                colIndices.map((c) => (
                  <div
                    key={`bench-${r}-${c}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-2 print:bg-white print:border-slate-500"
                  >
                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 px-0.5">
                      <span>
                        {isHi ? 'बेंच' : 'Bench'} {benchLabel(r, c)}
                      </span>
                      <span className="font-mono">R{r + 1}</span>
                    </div>

                    <div
                      className="grid gap-1.5"
                      style={{ gridTemplateColumns: `repeat(${seatsPerBench}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: seatsPerBench }, (_, s) => {
                        const k = seatKey(r, c, s);
                        const gap = isGapSeat(r, c, s, seatsPerBench, mode === 'exam' && examAlternateGap);
                        const slot = assignments[k];
                        const stu = slot?.student_id ? studentById.get(slot.student_id) : undefined;
                        const isOver = dragOverKey === k;
                        const isSelected = selectedSeatKey === k;
                        const tone = scoreTone(stu?.avgPercent ?? null);

                        if (gap) {
                          return (
                            <div
                              key={k}
                              className="min-h-[68px] rounded-lg border border-dashed border-slate-300 bg-slate-100/70 flex items-center justify-center text-[10px] text-slate-400 text-center px-1"
                            >
                              {isHi ? 'खाली गैप' : 'Gap'}
                            </div>
                          );
                        }

                        return (
                          <div
                            key={k}
                            draggable={Boolean(stu && !slot?.locked)}
                            onDragStart={() => {
                              if (stu && !slot?.locked) {
                                setDragPayload({ studentId: stu.id, fromSeat: k });
                              }
                            }}
                            onDragEnd={() => {
                              setDragPayload(null);
                              setDragOverKey(null);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (!slot?.locked) setDragOverKey(k);
                            }}
                            onDragLeave={() => {
                              if (dragOverKey === k) setDragOverKey(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDragOverKey(null);
                              if (dragPayload) {
                                placeOrSwapStudent(dragPayload.studentId, k, dragPayload.fromSeat);
                                setDragPayload(null);
                              }
                            }}
                            onClick={() => handleSeatClick(k)}
                            className={`relative min-h-[72px] rounded-lg border p-2 flex flex-col justify-between transition-colors select-none cursor-pointer ${
                              stu
                                ? isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : `bg-white text-slate-900 ${
                                      showInsights ? tone.ring : 'border-slate-300'
                                    } ${slot?.locked ? 'ring-1 ring-amber-400' : ''}`
                                : isOver || selectedStudentId || selectedSeatKey
                                ? 'bg-indigo-50/70 border-dashed border-indigo-400 text-indigo-700'
                                : 'bg-white/60 border-dashed border-slate-300 text-slate-400 hover:border-slate-400'
                            }`}
                          >
                            {stu ? (
                              <>
                                <div className="flex items-start justify-between gap-1">
                                  <span
                                    className={`text-[10px] font-mono tabular-nums font-bold ${
                                      isSelected ? 'text-indigo-100' : 'text-slate-500'
                                    }`}
                                  >
                                    #{stu.roll_number || '—'}
                                  </span>
                                  <div className="print:hidden flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleLockSeat(k);
                                      }}
                                      title={slot?.locked ? 'Unlock seat' : 'Pin / Lock seat'}
                                      className={`p-0.5 rounded cursor-pointer ${
                                        isSelected
                                          ? 'text-indigo-100 hover:bg-white/20'
                                          : slot?.locked
                                          ? 'text-amber-600 hover:bg-amber-50'
                                          : 'text-slate-400 hover:text-slate-700'
                                      }`}
                                    >
                                      {slot?.locked ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                                    </button>
                                    {!slot?.locked && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          removeFromSeat(k);
                                        }}
                                        title="Unassign student"
                                        className={`p-0.5 rounded cursor-pointer ${
                                          isSelected
                                            ? 'text-indigo-100 hover:bg-white/20'
                                            : 'text-slate-400 hover:text-rose-600'
                                        }`}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="text-[11px] font-semibold leading-tight line-clamp-2 my-0.5">
                                  {stu.name}
                                </div>
                                <div className="flex items-center justify-between gap-1 text-[10px]">
                                  {showInsights && stu.avgPercent !== null ? (
                                    <span
                                      className={`font-mono tabular-nums ${
                                        isSelected ? 'text-indigo-100' : tone.text
                                      }`}
                                    >
                                      {tone.label}
                                    </span>
                                  ) : (
                                    <span />
                                  )}
                                  {slot?.locked && (
                                    <span className={`font-medium ${isSelected ? 'text-indigo-100' : 'text-amber-700'}`}>
                                      Pinned
                                    </span>
                                  )}
                                </div>
                              </>
                            ) : (
                              <div className="flex-1 flex items-center justify-center text-[10px] font-medium">
                                {isHi ? 'खाली' : 'Empty'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Blackboard at bottom when Back View is active */}
          {backView && (
            <div className="rounded-xl bg-slate-900 text-white py-2.5 px-4 text-center">
              <div className="text-xs font-semibold tracking-wide">
                {isHi
                  ? `ब्लैकबोर्ड और शिक्षक डेस्क · ${roomName || 'Room 101'}`
                  : `Blackboard & Teacher's Desk · ${roomName || 'Room 101'}`}
              </div>
            </div>
          )}

          {/* Print-only Signature Footer */}
          <div className="hidden print:flex justify-between items-end pt-10 mt-6 border-t border-slate-300 text-xs text-slate-700">
            <div>Prepared by: {teacher?.name || 'Class Teacher'}</div>
            <div className="border-t border-slate-700 pt-1 px-8">Invigilator / Principal Signature</div>
          </div>
        </div>
      </div>
    </div>
  );
};
