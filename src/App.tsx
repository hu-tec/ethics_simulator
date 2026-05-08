import React, { useState, useEffect, useMemo } from "react";
import { X, Users, Award, CheckSquare, Settings, RefreshCw, Filter, Download, Calendar, Clock, BookOpen, User, Briefcase, FileText, Plus, Trash2, AlertCircle, CheckCircle2, MapPin, Calculator, Gauge, ArrowRight, Save, UploadCloud, MessageSquare, Megaphone, Hash } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type SubjectType = "Base" | "Tool" | "Content" | "Ethics" | "Break";
type PostType = "announcement" | "document" | "issue";

interface SubjectDef {
  id: string;
  category: SubjectType;
  name: string;
  isMandatory: boolean;
}

interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  type: SubjectType;
  subjectId: string;
  lecturerName: string;
  disabled?: boolean; // padding slot for days with fewer periods
}

interface DaySchedule {
  periods: { duration: number; breakAfter: number }[];
  lunchAfterPeriod: number;
  lunchDuration: number;
}

const DEFAULT_DAY_SCHEDULE: DaySchedule = {
  periods: [{ duration: 50, breakAfter: 10 }, { duration: 50, breakAfter: 10 }],
  lunchAfterPeriod: 0,
  lunchDuration: 60,
};

const buildDefaultDaySchedules = (): Record<string, DaySchedule> => {
  const result: Record<string, DaySchedule> = {};
  ["월", "화", "수", "목", "금", "토", "일"].forEach(d => {
    result[d] = { periods: [{ duration: 50, breakAfter: 10 }, { duration: 50, breakAfter: 10 }], lunchAfterPeriod: 0, lunchDuration: 60 };
  });
  return result;
};

interface Post {
  id: string;
  type: PostType;
  title: string;
  content: string;
  author: string;
  createdAt: string;
  comments: number;
}

const ALL_SUBJECTS: SubjectType[] = ["Base", "Tool", "Content", "Ethics", "Break"];
const DAYS_MAP = ["일", "월", "화", "수", "목", "금", "토"];
const DAYS_OF_WEEK = ["월", "화", "수", "목", "금", "토", "일"];

const MOCK_POSTS: Post[] = [
  { id: "1", type: "announcement", title: "[필독] 2026년 상반기 AI 강사 양성과정 워크샵", content: "안녕하세요. 교육팀입니다.\n다가오는 상반기 양성과정 워크샵 일정이 확정되었습니다.\n\n장소: 코엑스 컨퍼런스룸 401호\n일시: 2026.04.10 13:00\n준비물: 개인 노트북 필참", author: "김교육", createdAt: "2026-05-04", comments: 3 },
  { id: "2", type: "document", title: "사내 보안 규정 가이드라인 V2.1", content: "최근 개정된 사내 보안 규정 가이드라인 문서입니다.\n신규 입사자 교육 및 부서별 보안 점검 시 참고하시기 바랍니다.\n\n첨부파일(가상): 보안가이드라인_V2.1.pdf", author: "박보안", createdAt: "2026-05-03", comments: 0 },
  { id: "3", type: "issue", title: "강의장 빔프로젝터 연결 불량 (2강의장)", content: "2강의장 HDMI 케이블 단선이 의심됩니다.\n노트북 연결 시 화면이 계속 깜빡이는 현상이 있습니다. 빠른 교체 바랍니다.", author: "이강사", createdAt: "2026-05-02", comments: 1 },
  { id: "4", type: "announcement", title: "신규 AI 윤리 과목 커리큘럼 추가의 건", content: "생성형 AI 시대에 맞춘 신규 윤리 과목이 추가되었습니다.\n좌측 과목 사전에서 'AI Ethics 101'을 필수로 편성 바랍니다.", author: "운영진", createdAt: "2026-05-01", comments: 5 },
];

const addMinutes = (time: string, mins: number) => {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + mins;
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
};

export default function App() {
  // Global Tab State
  const [mainTab, setMainTab] = useState<"scheduler" | "board">("scheduler");

  // --- States ---
  const [courseInfo, setCourseInfo] = useState({
    startDate: "2026-03-09",
    endDate: "2026-03-31" 
  });

  const [courses, setCourses] = useState([
    { id: "c1", largeCategory: "TESOL", middleCategory: "교육", grade: "1급" }
  ]);

  const [instructors, setInstructors] = useState([
    { id: "i1", name: "김태솔 강사" }
  ]);

  const [excludedDates, setExcludedDates] = useState<string[]>([
    "2026-01-01","2026-02-16","2026-02-17","2026-02-18",
    "2026-03-01","2026-05-05","2026-05-24","2026-06-06",
    "2026-08-15","2026-09-24","2026-09-25","2026-09-26",
    "2026-10-03","2026-10-09","2026-12-25"
  ]);
  const [holidayInput, setHolidayInput] = useState("");

  const [classMath, setClassMath] = useState({
    targetClassCount: 100,
    classUnitMinutes: 50
  });

  const [constraintType, setConstraintType] = useState<"days" | "dailyMins" | "classUnit" | "targetClass" | "endDate">("days");
  const [constraintValue, setConstraintValue] = useState<number>(25);
  const [constraintEndDate, setConstraintEndDate] = useState<string>("2026-03-31");

  const [roomCount, setRoomCount] = useState<number>(2);

  const [timeSettings, setTimeSettings] = useState({
    selectedDays: ["월", "수", "금"],
    startTime: "09:00",
    endTime: "18:00",
    daySchedules: buildDefaultDaySchedules(),
  });

  const [activeDayTab, setActiveDayTab] = useState<string>("월");

  const [categoryReqs, setCategoryReqs] = useState<Record<SubjectType, number>>({
    Base: 5, Tool: 1, Content: 1, Ethics: 2, Break: 0
  });

  const [subjectDefs, setSubjectDefs] = useState<SubjectDef[]>([
    { id: "s-b1", category: "Base", name: "Base Intro", isMandatory: true },
    { id: "s-b2", category: "Base", name: "Base Advanced", isMandatory: false },
    { id: "s-t1", category: "Tool", name: "Tool Basics", isMandatory: true },
    { id: "s-c1", category: "Content", name: "Content Creation", isMandatory: false },
    { id: "s-e1", category: "Ethics", name: "AI Ethics 101", isMandatory: true },
    { id: "s-break", category: "Break", name: "Break / Lunch", isMandatory: false },
  ]);

  const [newSubjectInput, setNewSubjectInput] = useState("");
  const [newSubjectCat, setNewSubjectCat] = useState<SubjectType>("Base");

  const [matrix, setMatrix] = useState<TimeSlot[][][]>([]);
  const [calculatedDates, setCalculatedDates] = useState<Date[]>([]);

  // Board State
  const [selectedPost, setSelectedPost] = useState<Post | null>(MOCK_POSTS[0]);

  // Preview State
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // 1. Holiday Exclusion & Date Gen
  const getValidDates = (start: string, end: string, days: string[], excludes: string[]) => {
    const s = new Date(start);
    const e = new Date(end);
    const valid = [];
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return [];
    
    const exSet = new Set(excludes);

    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      const dayStr = DAYS_MAP[d.getDay()];
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (days.includes(dayStr) && !exSet.has(dateStr)) {
        valid.push(new Date(d));
      }
    }
    return valid;
  };

  // Compute time blocks for a given DaySchedule
  const computeTimeBlocks = (sched: DaySchedule, startTime: string) => {
    const blocks: { start: string; end: string }[] = [];
    let cur = startTime;
    sched.periods.forEach((p, pIdx) => {
      const start = cur;
      const end = addMinutes(start, p.duration);
      blocks.push({ start, end });
      const isLunch = sched.lunchAfterPeriod > 0 && (pIdx + 1) === sched.lunchAfterPeriod;
      cur = addMinutes(end, isLunch ? sched.lunchDuration : p.breakAfter);
    });
    return blocks;
  };

  const generateMatrix = (rooms: number, dates: Date[], settings: typeof timeSettings) => {
    const newMatrix: TimeSlot[][][] = [];

    // Determine max periods across all dates for uniform row count
    const maxPeriods = dates.reduce((max, date) => {
      const dayStr = DAYS_MAP[date.getDay()];
      const sched = settings.daySchedules[dayStr] || DEFAULT_DAY_SCHEDULE;
      return Math.max(max, sched.periods.length);
    }, 1);

    for (let c = 0; c < rooms; c++) {
      const roundDays: TimeSlot[][] = [];
      for (let r = 0; r < dates.length; r++) {
        const dayStr = DAYS_MAP[dates[r].getDay()];
        const sched = settings.daySchedules[dayStr] || DEFAULT_DAY_SCHEDULE;
        const blocks = computeTimeBlocks(sched, settings.startTime);
        const slots: TimeSlot[] = Array.from({ length: maxPeriods }, (_, pIdx) => {
          if (pIdx < blocks.length) {
            return { id: `${c}-${r}-${pIdx}`, startTime: blocks[pIdx].start, endTime: blocks[pIdx].end, type: "Base" as SubjectType, subjectId: "", lecturerName: "", disabled: false };
          }
          return { id: `${c}-${r}-${pIdx}`, startTime: "-", endTime: "-", type: "Base" as SubjectType, subjectId: "", lecturerName: "", disabled: true };
        });
        roundDays.push(slots);
      }
      newMatrix.push(roundDays);
    }
    return newMatrix;
  };

  useEffect(() => {
    const dates = getValidDates(courseInfo.startDate, courseInfo.endDate, timeSettings.selectedDays, excludedDates);
    setCalculatedDates(dates);
    
    setMatrix(prevMatrix => {
      const fresh = generateMatrix(roomCount, dates, timeSettings);
      for(let c = 0; c < Math.min(prevMatrix.length, fresh.length); c++) {
        for(let r = 0; r < Math.min(prevMatrix[c].length, fresh[c].length); r++) {
          for(let s = 0; s < Math.min(prevMatrix[c][r].length, fresh[c][r].length); s++) {
             fresh[c][r][s].subjectId = prevMatrix[c][r][s].subjectId;
             fresh[c][r][s].type = prevMatrix[c][r][s].type;
             fresh[c][r][s].lecturerName = prevMatrix[c][r][s].lecturerName;
          }
        }
      }
      return fresh;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseInfo.startDate, courseInfo.endDate, timeSettings.selectedDays, excludedDates, roomCount, timeSettings.startTime, timeSettings.daySchedules]);

  const conflicts = useMemo(() => {
    const confSet = new Set<string>();
    const lecturerMap = new Map<string, string>(); 

    matrix.forEach((roomDays, rIdx) => {
      roomDays.forEach((roundSlots, roundIdx) => {
        const date = calculatedDates[roundIdx];
        if(!date) return;
        const dateStr = date.toISOString().split('T')[0];
        roundSlots.forEach(slot => {
          if(!slot.lecturerName.trim()) return;
          const key = `${dateStr}_${slot.startTime}_${slot.lecturerName.trim()}`;
          if(lecturerMap.has(key)) {
            confSet.add(slot.id); 
            confSet.add(lecturerMap.get(key)!); 
          } else {
            lecturerMap.set(key, slot.id);
          }
        });
      });
    });
    return confSet;
  }, [matrix, calculatedDates]);

  const validationStatus = useMemo(() => {
    const assignedIds = new Set<string>();
    let totalScheduledMins = 0;

    matrix.flat(2).forEach(slot => {
      if (slot.subjectId && slot.subjectId !== "s-break") {
        assignedIds.add(slot.subjectId);
        const [sh, sm] = slot.startTime.split(':').map(Number);
        const [eh, em] = slot.endTime.split(':').map(Number);
        const diffMins = (eh * 60 + em) - (sh * 60 + sm);
        totalScheduledMins += diffMins;
      }
    });

    const status: Record<SubjectType, { assignedCount: number, requiredCount: number, missingMandatory: string[] }> = {
      Base: { assignedCount: 0, requiredCount: categoryReqs.Base, missingMandatory: [] },
      Tool: { assignedCount: 0, requiredCount: categoryReqs.Tool, missingMandatory: [] },
      Content: { assignedCount: 0, requiredCount: categoryReqs.Content, missingMandatory: [] },
      Ethics: { assignedCount: 0, requiredCount: categoryReqs.Ethics, missingMandatory: [] },
      Break: { assignedCount: 0, requiredCount: 0, missingMandatory: [] },
    };

    subjectDefs.forEach(sub => {
      const isAssigned = assignedIds.has(sub.id);
      if (isAssigned) status[sub.category].assignedCount++;
      if (sub.isMandatory && !isAssigned) status[sub.category].missingMandatory.push(sub.name);
    });
    
    const scheduledClasses = totalScheduledMins / classMath.classUnitMinutes;

    return { status, totalScheduledMins, scheduledClasses };
  }, [matrix, subjectDefs, categoryReqs, classMath.classUnitMinutes]);

  // Per-day average daily minutes for simulation
  const avgDailyMins = useMemo(() => {
    const days = timeSettings.selectedDays;
    if (days.length === 0) return 0;
    const total = days.reduce((sum, day) => {
      const sched = timeSettings.daySchedules[day] || DEFAULT_DAY_SCHEDULE;
      return sum + sched.periods.reduce((s, p) => s + p.duration, 0);
    }, 0);
    return Math.round(total / days.length);
  }, [timeSettings.selectedDays, timeSettings.daySchedules]);

  const targetMins = classMath.targetClassCount * classMath.classUnitMinutes;
  const availableDays = calculatedDates.length;
  
  // Simulator Additional Metrics
  const totalTimeH = (targetMins / 60).toFixed(1);
  const dailyClassCount = (avgDailyMins / classMath.classUnitMinutes).toFixed(1);
  
  // Exact 100% Matching Logic
  const totalSimulatedMins = availableDays * avgDailyMins;
  const minsDiff = totalSimulatedMins - targetMins;
  const isExactMatch = minsDiff === 0;
  const possibleProgress = (totalSimulatedMins / classMath.classUnitMinutes).toFixed(1);

  const formatVal = (val: number) => Number.isInteger(val) ? val.toString() : val.toFixed(1);

  // Reverse Calculations (역산)
  const reqDays = Number(dailyClassCount) > 0 ? (classMath.targetClassCount / Number(dailyClassCount)) : 0;
  const reqDailyMins = availableDays > 0 ? ((classMath.targetClassCount * classMath.classUnitMinutes) / availableDays) : 0;
  const reqUnit = (avgDailyMins > 0 && availableDays > 0) ? ((avgDailyMins * availableDays) / classMath.targetClassCount) : 0;

  // Custom Reverse Calculator
  const customReverseResults = useMemo(() => {
    const T = classMath.targetClassCount;
    const U = classMath.classUnitMinutes;
    const D = avgDailyMins;
    const S = availableDays;
    const V = constraintValue;

    if (constraintType === "days") {
      const neededD = V > 0 ? (T * U) / V : 0;
      const maxU = V > 0 ? (V * D) / T : 0;
      const maxT = U > 0 ? (V * D) / U : 0;
      return [
        { label: "필요 일일 수업", value: `${formatVal(neededD)}분`, status: D === neededD ? "ok" : "warn" },
        { label: "1CL 필요 단위", value: `${formatVal(maxU)}분/CL`, status: U === maxU ? "ok" : "warn" },
        { label: "정확한 목표량", value: `${formatVal(maxT)} CL`, status: T === maxT ? "ok" : "warn" }
      ];
    } else if (constraintType === "dailyMins") {
      const neededS = V > 0 ? (T * U) / V : 0;
      const maxU = T > 0 ? (S * V) / T : 0;
      const maxT = U > 0 ? (S * V) / U : 0;
      return [
        { label: "필요 총 수업일", value: `${formatVal(neededS)}일`, status: S === neededS ? "ok" : "warn" },
        { label: "1CL 필요 단위", value: `${formatVal(maxU)}분/CL`, status: U === maxU ? "ok" : "warn" },
        { label: "정확한 목표량", value: `${formatVal(maxT)} CL`, status: T === maxT ? "ok" : "warn" }
      ];
    } else if (constraintType === "classUnit") {
      const neededS = D > 0 ? (T * V) / D : 0;
      const neededD = S > 0 ? (T * V) / S : 0;
      const maxT = V > 0 ? (S * D) / V : 0;
      return [
        { label: "필요 총 수업일", value: `${formatVal(neededS)}일`, status: S === neededS ? "ok" : "warn" },
        { label: "필요 일일 수업", value: `${formatVal(neededD)}분`, status: D === neededD ? "ok" : "warn" },
        { label: "정확한 목표량", value: `${formatVal(maxT)} CL`, status: T === maxT ? "ok" : "warn" }
      ];
    } else if (constraintType === "endDate") {
      const eDates = getValidDates(courseInfo.startDate, constraintEndDate, timeSettings.selectedDays, excludedDates);
      const tempS = eDates.length;
      const neededD = tempS > 0 ? (T * U) / tempS : 0;
      const maxU = tempS > 0 ? (tempS * D) / T : 0;
      const maxT = U > 0 ? (tempS * D) / U : 0;
      return [
        { label: "필요 일일 수업", value: `${formatVal(neededD)}분`, status: D === neededD ? "ok" : "warn" },
        { label: "1CL 필요 단위", value: `${formatVal(maxU)}분/CL`, status: U === maxU ? "ok" : "warn" },
        { label: "정확한 목표량", value: `${formatVal(maxT)} CL`, status: T === maxT ? "ok" : "warn" }
      ];
    } else {
      // constraintType === "targetClass"
      const neededS = D > 0 ? (V * U) / D : 0;
      const neededD = S > 0 ? (V * U) / S : 0;
      const maxU = V > 0 ? (S * D) / V : 0;
      return [
        { label: "필요 총 수업일", value: `${formatVal(neededS)}일`, status: S === neededS ? "ok" : "warn" },
        { label: "필요 일일 수업", value: `${formatVal(neededD)}분`, status: D === neededD ? "ok" : "warn" },
        { label: "1CL 필요 단위", value: `${formatVal(maxU)}분/CL`, status: U === maxU ? "ok" : "warn" }
      ];
    }
  }, [constraintType, constraintValue, constraintEndDate, courseInfo.startDate, timeSettings.selectedDays, excludedDates, classMath.targetClassCount, classMath.classUnitMinutes, avgDailyMins, availableDays]);

  const handleAddHoliday = () => {
    if(holidayInput && !excludedDates.includes(holidayInput)) {
      setExcludedDates([...excludedDates, holidayInput]);
      setHolidayInput("");
    }
  };

  const handleDayToggle = (day: string) => {
    setTimeSettings(prev => ({ ...prev, selectedDays: prev.selectedDays.includes(day) ? prev.selectedDays.filter(d => d !== day) : [...prev.selectedDays, day] }));
    setActiveDayTab(day);
  };

  const updateDaySched = (day: string, updater: (prev: DaySchedule) => DaySchedule) => {
    setTimeSettings(prev => ({
      ...prev,
      daySchedules: { ...prev.daySchedules, [day]: updater(prev.daySchedules[day] || DEFAULT_DAY_SCHEDULE) }
    }));
  };

  const addPeriodForDay = (day: string) => updateDaySched(day, s => ({ ...s, periods: [...s.periods, { duration: 50, breakAfter: 10 }] }));
  const removePeriodForDay = (day: string, idx: number) => updateDaySched(day, s => ({ ...s, periods: s.periods.filter((_, i) => i !== idx) }));
  const updatePeriodForDay = (day: string, idx: number, field: string, value: number) => updateDaySched(day, s => {
    const np = [...s.periods];
    np[idx] = { ...np[idx], [field]: value };
    return { ...s, periods: np };
  });

  const handleAddSubject = () => {
    if (!newSubjectInput.trim()) return;
    setSubjectDefs([...subjectDefs, { id: Math.random().toString(36).substring(7), category: newSubjectCat, name: newSubjectInput, isMandatory: false }]);
    setNewSubjectInput("");
  };

  const handleToggleMandatory = (id: string) => {
    setSubjectDefs(prev => prev.map(s => s.id === id ? { ...s, isMandatory: !s.isMandatory } : s));
  };

  const handleRemoveSubject = (id: string) => {
    setSubjectDefs(prev => prev.filter(s => s.id !== id));
  };

  const updateSlot = (rIdx: number, dIdx: number, sIdx: number, field: keyof TimeSlot, value: any) => {
    const newMatrix = [...matrix];
    if (field === "subjectId") {
      const subj = subjectDefs.find(s => s.id === value);
      newMatrix[rIdx][dIdx][sIdx] = { 
        ...newMatrix[rIdx][dIdx][sIdx], 
        subjectId: value, 
        type: subj ? subj.category : "Base",
        lecturerName: newMatrix[rIdx][dIdx][sIdx].lecturerName || (instructors[0]?.name || "")
      };
    } else {
      newMatrix[rIdx][dIdx][sIdx] = { ...newMatrix[rIdx][dIdx][sIdx], [field]: value };
    }
    setMatrix(newMatrix);
  };

  const fillRight = (rIdx: number, startRoundIdx: number, sIdx: number) => {
    const newMatrix = [...matrix];
    const sourceSlot = newMatrix[rIdx][startRoundIdx][sIdx];
    for(let i = startRoundIdx + 1; i < newMatrix[rIdx].length; i++) {
      newMatrix[rIdx][i][sIdx] = { 
        ...newMatrix[rIdx][i][sIdx], 
        subjectId: sourceSlot.subjectId, 
        type: sourceSlot.type, 
        lecturerName: sourceSlot.lecturerName 
      };
    }
    setMatrix(newMatrix);
  };

  const saveToLocal = () => {
    const data = { courseInfo, courses, instructors, classMath, roomCount, timeSettings, categoryReqs, subjectDefs, excludedDates, matrix };
    localStorage.setItem('ethics_v2_save', JSON.stringify(data));
    alert("현재 스케줄 데이터가 브라우저에 저장되었습니다.");
  };

  const loadFromLocal = () => {
    const saved = localStorage.getItem('ethics_v2_save');
    if(saved) {
      try {
        const d = JSON.parse(saved);
        setCourseInfo(d.courseInfo);
        if (d.courses) setCourses(d.courses);
        if (d.instructors) setInstructors(d.instructors);
        setClassMath(d.classMath);
        setRoomCount(d.roomCount);
        setTimeSettings(d.timeSettings);
        setCategoryReqs(d.categoryReqs);
        setSubjectDefs(d.subjectDefs);
        setExcludedDates(d.excludedDates || []);
        setMatrix(d.matrix);
        alert("데이터를 성공적으로 불러왔습니다.");
      } catch(e) { alert("불러오기 실패"); }
    } else {
      alert("저장된 데이터가 없습니다.");
    }
  };

  const exportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "강의실,날짜,차수,교시,시작시간,종료시간,카테고리,과목명,강사명\n";
    matrix.forEach((roomDays, rIdx) => {
      roomDays.forEach((roundSlots, roundIdx) => {
        const date = calculatedDates[roundIdx];
        const dateStr = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} (${DAYS_MAP[date.getDay()]})` : "";
        roundSlots.forEach((slot, sIdx) => {
          const sub = subjectDefs.find(s => s.id === slot.subjectId);
          const subName = sub ? sub.name : (slot.subjectId === "s-break" ? "Break" : "");
          csvContent += `강의실 ${rIdx+1},${dateStr},${roundIdx+1}차수,${sIdx+1}교시,${slot.startTime},${slot.endTime},${slot.type},${subName},${slot.lecturerName}\n`;
        });
      });
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "curriculum_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetMatrix = () => {
    if(confirm("모든 배정 내역을 초기화하시겠습니까?")) {
      const dates = getValidDates(courseInfo.startDate, courseInfo.endDate, timeSettings.selectedDays, excludedDates);
      setMatrix(generateMatrix(roomCount, dates, timeSettings));
    }
  };

  const getSlotStyle = (type: SubjectType, isConflict: boolean) => {
    const base = isConflict ? "ring-2 ring-red-500 ring-inset relative z-10 shadow-[0_0_8px_rgba(239,68,68,0.5)] bg-red-50" : "";
    if (isConflict) return base;

    switch (type) {
      case "Ethics": return "bg-red-50 text-red-900 border-red-200 focus-within:ring-1 focus-within:ring-red-400";
      case "Tool": return "bg-blue-50 text-blue-900 border-blue-200 focus-within:ring-1 focus-within:ring-blue-400";
      case "Content": return "bg-amber-50 text-amber-900 border-amber-200 focus-within:ring-1 focus-within:ring-amber-400";
      case "Break": return "bg-slate-100 text-slate-500 border-dashed border-slate-300";
      default: return "bg-white text-slate-800 border-slate-200 focus-within:ring-1 focus-within:ring-slate-400";
    }
  };

  return (
    <div className="h-screen bg-slate-200 p-2 font-sans flex flex-col gap-2 overflow-hidden text-[11px]">
      
      {/* Top Global Navigation Layer */}
      <div className="bg-white border border-slate-300 shadow-sm flex flex-col shrink-0 z-50">
        
        {/* Row 1: Global Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100">
          <div className="flex">
            <button 
              onClick={() => setMainTab("scheduler")}
              className={cn("px-6 py-2.5 text-[11px] font-bold border-r border-slate-200 transition-colors flex items-center gap-2", 
                mainTab === "scheduler" ? "bg-indigo-600 text-white shadow-inner" : "bg-white text-slate-500 hover:bg-slate-50")}
            >
              <Calendar size={14} /> 커리큘럼 매트릭스
            </button>
            <button 
              onClick={() => setMainTab("board")}
              className={cn("px-6 py-2.5 text-[11px] font-bold border-r border-slate-200 transition-colors flex items-center gap-2", 
                mainTab === "board" ? "bg-slate-800 text-white shadow-inner" : "bg-white text-slate-500 hover:bg-slate-50")}
            >
              <MessageSquare size={14} /> 사내 문서함 (HUB)
            </button>
          </div>
          <div className="px-6 text-[10px] font-black tracking-widest text-slate-400 flex items-center gap-2">
            <Settings size={12} /> ETHICS PLANNER V2
          </div>
        </div>

        {/* Row 2: Contextual Toolbar (Scheduler Only) */}
        {mainTab === "scheduler" && (
          <div className="p-1.5 flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              {/* Dynamic Info */}
              <div className="flex items-center gap-3 text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 border border-indigo-200">
                <span className="flex items-center gap-1"><Calendar size={12}/> {courseInfo.startDate} ~ {courseInfo.endDate}</span>
                <span className="flex items-center gap-1">총 {calculatedDates.length}일 (차수)</span>
              </div>
              <div className="h-4 w-px bg-slate-300" />
              {/* Classes Requirement Progress */}
              <div className="flex items-center gap-2">
                <div className="flex flex-col text-[9px] font-bold leading-none">
                  <span className="text-slate-500">배정된 시수 (Classes)</span>
                  <span className={cn(
                    validationStatus.scheduledClasses >= classMath.targetClassCount ? "text-emerald-600" : "text-indigo-600"
                  )}>
                    {validationStatus.scheduledClasses.toFixed(1)} / {classMath.targetClassCount} 클래스
                  </span>
                </div>
                <div className="w-32 h-2.5 bg-slate-200 rounded-full overflow-hidden flex border border-slate-300">
                  <div 
                    className={cn("h-full transition-all", validationStatus.scheduledClasses >= classMath.targetClassCount ? "bg-emerald-500" : "bg-indigo-500")} 
                    style={{ width: `${Math.min(100, (validationStatus.scheduledClasses / classMath.targetClassCount) * 100)}%` }} 
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button onClick={loadFromLocal} className="flex items-center gap-1 border border-slate-300 bg-white px-2 py-0.5 font-bold hover:bg-slate-50 text-slate-600">
                <UploadCloud size={10}/> 불러오기
              </button>
              <button onClick={saveToLocal} className="flex items-center gap-1 border border-slate-300 bg-white px-2 py-0.5 font-bold hover:bg-slate-50 text-indigo-600">
                <Save size={10}/> 저장
              </button>
              <div className="w-px h-4 bg-slate-300 mx-1"/>
              <button onClick={resetMatrix} className="flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-0.5 font-bold hover:bg-slate-100 text-slate-700">
                <RefreshCw size={10}/> 표 초기화
              </button>
              <button onClick={exportCSV} className="flex items-center gap-1 border border-slate-300 bg-emerald-50 text-emerald-700 px-2 py-0.5 font-bold hover:bg-emerald-100">
                <Download size={10}/> 엑셀(CSV) 다운로드
              </button>
              <button onClick={() => setIsPreviewOpen(true)} className="flex items-center gap-1 border border-slate-300 bg-blue-50 text-blue-700 px-2 py-0.5 font-bold hover:bg-blue-100">
                <FileText size={10}/> 요약(Word) 미리보기
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area Routing */}
      {mainTab === "scheduler" ? (
        <div className="flex flex-1 gap-2 overflow-hidden">
          {/* Left Sidebar */}
          <div className="w-72 flex flex-col gap-2 shrink-0 overflow-y-auto">
            
            {/* Section 1: Course Info */}
            <div className="bg-white border border-slate-300 shadow-sm p-2 flex flex-col gap-1.5 shrink-0">
              <div className="text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1 flex items-center gap-1">
                <FileText size={10} /> 기본 정보 (COURSE INFO)
              </div>

              <div className="flex flex-col gap-1 border border-slate-200 bg-slate-50 p-1.5 rounded-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold text-slate-500">교육과정 풀 (대분류)</span>
                  <button onClick={() => setCourses([...courses, { id: Date.now().toString(), largeCategory: "", middleCategory: "", grade: "" }])} className="text-blue-600 hover:text-blue-800"><Plus size={10}/></button>
                </div>
                {courses.map(c => (
                  <div key={c.id} className="flex gap-1 items-center">
                    <input value={c.largeCategory} onChange={e => setCourses(courses.map(x => x.id === c.id ? {...x, largeCategory: e.target.value} : x))} className="w-1/3 border border-slate-300 px-1 py-0.5 bg-white outline-none" placeholder="대분류" />
                    <input value={c.middleCategory} onChange={e => setCourses(courses.map(x => x.id === c.id ? {...x, middleCategory: e.target.value} : x))} className="w-1/3 border border-slate-300 px-1 py-0.5 bg-white outline-none" placeholder="중분류" />
                    <input value={c.grade} onChange={e => setCourses(courses.map(x => x.id === c.id ? {...x, grade: e.target.value} : x))} className="w-1/3 border border-slate-300 px-1 py-0.5 bg-white outline-none" placeholder="급수" />
                    {courses.length > 1 && <button onClick={() => setCourses(courses.filter(x => x.id !== c.id))} className="text-red-500 shrink-0"><Trash2 size={10}/></button>}
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1 border border-slate-200 bg-slate-50 p-1.5 rounded-sm mt-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold text-slate-500">강사 풀 (Instructors)</span>
                  <button onClick={() => setInstructors([...instructors, { id: Date.now().toString(), name: "" }])} className="text-blue-600 hover:text-blue-800"><Plus size={10}/></button>
                </div>
                {instructors.map(i => (
                  <div key={i.id} className="flex gap-1 items-center">
                    <input value={i.name} onChange={e => setInstructors(instructors.map(x => x.id === i.id ? {...x, name: e.target.value} : x))} className="w-full border border-slate-300 px-1 py-0.5 bg-white outline-none" placeholder="강사 이름" />
                    {instructors.length > 1 && <button onClick={() => setInstructors(instructors.filter(x => x.id !== i.id))} className="text-red-500 shrink-0"><Trash2 size={10}/></button>}
                  </div>
                ))}
              </div>
              
              <div className="flex gap-1 items-center bg-slate-50 p-1 border border-slate-200 mt-0.5">
                <span className="font-bold text-slate-600 shrink-0">기간</span>
                <input type="date" value={courseInfo.startDate} onChange={e => setCourseInfo({...courseInfo, startDate: e.target.value})} className="w-full bg-transparent outline-none text-[9px] font-bold" />
                <span className="text-slate-400">~</span>
                <input type="date" value={courseInfo.endDate} onChange={e => setCourseInfo({...courseInfo, endDate: e.target.value})} className="w-full bg-transparent outline-none text-[9px] font-bold" />
              </div>

              {/* HOLIDAY EXCLUSION */}
              <div className="flex flex-col gap-1 mt-1 pt-1 border-t border-slate-100">
                <span className="text-slate-500 font-bold text-[9px]">휴강일 / 공휴일 예외 처리</span>
                <div className="flex items-center gap-1">
                  <input type="date" value={holidayInput} onChange={e => setHolidayInput(e.target.value)} className="flex-1 border border-slate-300 px-1 py-0.5 text-[9px] outline-none bg-white"/>
                  <button onClick={handleAddHoliday} className="bg-slate-700 text-white px-2 py-0.5 font-bold hover:bg-slate-800">추가</button>
                </div>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {excludedDates.map(d => (
                    <span key={d} className="bg-rose-50 text-rose-600 border border-rose-200 px-1 py-0.5 text-[8px] font-bold flex items-center gap-1 rounded-sm">
                      {d}
                      <button onClick={() => setExcludedDates(excludedDates.filter(ex => ex !== d))}><Trash2 size={8}/></button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 2: Class Math & Settings */}
            <div className="bg-white border border-slate-300 shadow-sm p-2 flex flex-col gap-1.5 shrink-0">
              <div className="text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1 flex items-center gap-1">
                <Calculator size={10} /> 시수 계산 설정 (CLASS CALCULATION)
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-bold">목표 클래스 수 (시수)</span>
                <input type="number" min={1} value={classMath.targetClassCount} onChange={e => setClassMath({...classMath, targetClassCount: Number(e.target.value)})} className="w-12 border border-slate-300 px-1 py-0.5 bg-indigo-50 text-center outline-none font-bold text-indigo-700" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">1클래스 기준 시간 (분)</span>
                <input type="number" min={1} value={classMath.classUnitMinutes} onChange={e => setClassMath({...classMath, classUnitMinutes: Number(e.target.value)})} className="w-12 border border-slate-300 px-1 py-0.5 bg-slate-50 text-center outline-none" />
              </div>
              <div className="border-t border-slate-100 my-0.5"></div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-bold text-indigo-700">운영 강의실 수 (Rooms)</span>
                <input type="number" min={1} max={10} value={roomCount} onChange={e => setRoomCount(Number(e.target.value))} className="w-12 border border-indigo-300 px-1 py-0.5 bg-indigo-50 text-center outline-none font-bold" />
              </div>
            </div>

            {/* Section 3: Time Settings */}
            <div className="bg-white border border-slate-300 shadow-sm p-2 flex flex-col gap-1.5 shrink-0">
              <div className="text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1 flex items-center gap-1">
                <Clock size={10} /> 시간표 규칙 (SCHEDULE RULES — 요일별 개별 설정)
              </div>

              {/* Day toggle row — clicking also switches active tab */}
              <div className="flex items-center justify-between gap-0.5 bg-slate-100 p-0.5 border border-slate-200 rounded-sm">
                {DAYS_OF_WEEK.map(day => (
                  <button
                    key={day}
                    onClick={() => handleDayToggle(day)}
                    className={cn(
                      "flex-1 py-0.5 text-center font-bold text-[10px] rounded-sm transition-colors",
                      timeSettings.selectedDays.includes(day) ? "bg-slate-700 text-white shadow-sm" : "text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center justify-between bg-slate-50 p-1 border border-slate-200 rounded-sm flex-1">
                  <span className="text-slate-600 shrink-0">시작 시간</span>
                  <input type="time" value={timeSettings.startTime} onChange={e => setTimeSettings({...timeSettings, startTime: e.target.value})} className="w-16 border border-slate-300 px-1 py-0.5 bg-white text-center outline-none" />
                </div>
                <div className="flex items-center justify-between bg-slate-50 p-1 border border-slate-200 rounded-sm flex-1">
                  <span className="text-slate-600 shrink-0">종료 시간 (목표)</span>
                  <input type="time" value={timeSettings.endTime} onChange={e => setTimeSettings({...timeSettings, endTime: e.target.value})} className="w-16 border border-slate-300 px-1 py-0.5 bg-white text-center outline-none" />
                </div>
              </div>

              {/* Per-day tab picker (only selected days) */}
              {timeSettings.selectedDays.length > 0 && (
                <>
                  <div className="flex gap-0.5 mt-1 flex-wrap">
                    {timeSettings.selectedDays.map(day => {
                      const sched = timeSettings.daySchedules[day] || DEFAULT_DAY_SCHEDULE;
                      const mins = sched.periods.reduce((s, p) => s + p.duration, 0);
                      return (
                        <button
                          key={day}
                          onClick={() => setActiveDayTab(day)}
                          className={cn(
                            "px-2 py-1 text-[9px] font-bold rounded border transition-colors",
                            activeDayTab === day
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-slate-50 text-slate-600 border-slate-300 hover:border-indigo-400"
                          )}
                        >
                          {day} <span className="opacity-70">({mins}분)</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active day schedule editor */}
                  {(() => {
                    const day = activeDayTab;
                    if (!timeSettings.selectedDays.includes(day)) return null;
                    const sched = timeSettings.daySchedules[day] || DEFAULT_DAY_SCHEDULE;
                    return (
                      <div className="border border-indigo-200 bg-indigo-50/40 p-1.5 flex flex-col gap-1 rounded">
                        <div className="flex items-center justify-between text-[9px] font-bold text-indigo-700 mb-0.5">
                          <span>[ {day}요일 ] 교시 설정</span>
                          <button onClick={() => addPeriodForDay(day)} className="flex items-center gap-0.5 bg-indigo-100 border border-indigo-200 px-1.5 py-0.5 rounded hover:bg-indigo-200 text-indigo-700">
                            <Plus size={8}/> 교시 추가
                          </button>
                        </div>

                        {sched.periods.map((p, idx) => {
                          const isLunchAfter = sched.lunchAfterPeriod > 0 && (idx + 1) === sched.lunchAfterPeriod;
                          return (
                            <div key={idx} className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1 text-[9px]">
                                <span className="w-8 shrink-0 font-bold">{idx + 1}교시:</span>
                                <input type="number" value={p.duration} onChange={e => updatePeriodForDay(day, idx, 'duration', Number(e.target.value))} className="w-10 border border-slate-300 px-1 py-0.5 text-center text-indigo-700 font-bold bg-white"/>
                                <span className="text-slate-400">분</span>
                                {!isLunchAfter && (
                                  <>
                                    <span className="text-slate-300">|</span>
                                    <span className="text-slate-500">휴식:</span>
                                    <input type="number" value={p.breakAfter} onChange={e => updatePeriodForDay(day, idx, 'breakAfter', Number(e.target.value))} className="w-10 border border-slate-300 px-1 py-0.5 text-center bg-white"/>
                                    <span className="text-slate-400">분</span>
                                  </>
                                )}
                                {sched.periods.length > 1 && (
                                  <button onClick={() => removePeriodForDay(day, idx)} className="text-rose-500 ml-auto hover:bg-rose-100 px-0.5 rounded"><Trash2 size={10}/></button>
                                )}
                              </div>
                              {isLunchAfter && (
                                <div className="ml-8 text-[8px] text-orange-600 font-bold bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded">
                                  🍱 점심 {sched.lunchDuration}분 → {addMinutes(
                                    (() => { let t = timeSettings.startTime; sched.periods.slice(0, idx + 1).forEach((pp, pi) => { t = addMinutes(t, pp.duration); t = addMinutes(t, pi + 1 === sched.lunchAfterPeriod ? sched.lunchDuration : pp.breakAfter); }); return t; })(),
                                    0
                                  )} 부터 재개
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Lunch settings for this day */}
                        <div className="border-t border-orange-200 mt-1 pt-1 flex flex-col gap-1">
                          <div className="flex items-center justify-between text-[9px]">
                            <span className="text-orange-700 font-bold">🍱 점심 (N교시 후)</span>
                            <div className="flex items-center gap-1">
                              <input type="number" min={0} max={sched.periods.length} value={sched.lunchAfterPeriod}
                                onChange={e => updateDaySched(day, s => ({ ...s, lunchAfterPeriod: Number(e.target.value) }))}
                                className="w-10 border border-orange-300 px-1 py-0.5 text-center bg-white font-bold"/>
                              <span className="text-slate-400">교시</span>
                            </div>
                          </div>
                          {sched.lunchAfterPeriod > 0 && (
                            <div className="flex items-center justify-between text-[9px]">
                              <span className="text-slate-600">점심 길이</span>
                              <div className="flex items-center gap-1">
                                <input type="number" min={0} value={sched.lunchDuration}
                                  onChange={e => updateDaySched(day, s => ({ ...s, lunchDuration: Number(e.target.value) }))}
                                  className="w-10 border border-slate-300 px-1 py-0.5 text-center bg-white"/>
                                <span className="text-slate-400">분</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {(() => {
                          let t = timeSettings.startTime;
                          sched.periods.forEach((p, idx) => {
                            t = addMinutes(t, p.duration);
                            const isLunchAfter = sched.lunchAfterPeriod > 0 && (idx + 1) === sched.lunchAfterPeriod;
                            if (idx < sched.periods.length - 1) {
                              t = addMinutes(t, isLunchAfter ? sched.lunchDuration : p.breakAfter);
                            }
                          });
                          const actualEndTime = t;
                          
                          const [aH, aM] = actualEndTime.split(':').map(Number);
                          const [tH, tM] = timeSettings.endTime.split(':').map(Number);
                          const actualMins = aH * 60 + aM;
                          const targetMins = tH * 60 + tM;
                          const diff = targetMins - actualMins;

                          return (
                            <div className="mt-1 flex items-center justify-between p-1.5 bg-white border border-slate-200 rounded-sm">
                              <span className="text-[9px] font-bold text-slate-500">실제 종료 시간: <span className="text-slate-800">{actualEndTime}</span></span>
                              <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded", diff === 0 ? "bg-emerald-100 text-emerald-700" : diff > 0 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700")}>
                                {diff === 0 ? "정확히 일치!" : diff > 0 ? `목표까지 ${diff}분 여유` : `목표를 ${Math.abs(diff)}분 초과`}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            {/* Section 4: Subject Dictionary */}
            <div className="bg-white border border-slate-300 shadow-sm p-2 flex flex-col gap-1.5 shrink-0 min-h-[300px]">
              <div className="text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1 flex items-center justify-between shrink-0">
                <span className="flex items-center gap-1"><BookOpen size={10} /> 과목 사전 & 요구량</span>
              </div>
              
              <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2">
                {ALL_SUBJECTS.filter(s => s !== "Break").map(cat => {
                  const req = categoryReqs[cat];
                  const defs = subjectDefs.filter(s => s.category === cat);
                  return (
                    <div key={cat} className="border border-slate-200 p-1 bg-slate-50 flex flex-col gap-1">
                      <div className="flex justify-between items-center border-b border-slate-200 pb-0.5 mb-0.5">
                        <span className={cn("font-bold text-[10px]", 
                          cat === 'Ethics' ? 'text-red-600' : cat === 'Tool' ? 'text-blue-600' : cat === 'Content' ? 'text-amber-600' : 'text-slate-700'
                        )}>{cat}</span>
                        <div className="flex items-center gap-1 text-[9px]">
                          요구: <input type="number" value={req} onChange={e => setCategoryReqs({...categoryReqs, [cat]: Number(e.target.value)})} className="w-8 border border-slate-300 text-center py-0.5 font-bold" />
                        </div>
                      </div>
                      {defs.map(sub => (
                        <div key={sub.id} className="flex items-center gap-1 bg-white border border-slate-200 px-1 py-0.5 group">
                          <button onClick={() => handleToggleMandatory(sub.id)} className={cn("shrink-0", sub.isMandatory ? "text-rose-500" : "text-slate-300 hover:text-rose-300")}>
                            <AlertCircle size={10} fill={sub.isMandatory ? "currentColor" : "none"} />
                          </button>
                          <span className={cn("flex-1 truncate", sub.isMandatory && "font-bold text-slate-800")}>{sub.name}</span>
                          <button onClick={() => handleRemoveSubject(sub.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100"><Trash2 size={10}/></button>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 mt-1 shrink-0 bg-slate-100 p-1 border border-slate-200">
                <select value={newSubjectCat} onChange={e => setNewSubjectCat(e.target.value as SubjectType)} className="w-16 border border-slate-300 py-0.5 text-[9px] outline-none bg-white">
                  {ALL_SUBJECTS.filter(s => s !== "Break").map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <input value={newSubjectInput} onChange={e => setNewSubjectInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddSubject()} placeholder="과목 추가..." className="flex-1 border border-slate-300 px-1 py-0.5 text-[10px] outline-none" />
                <button onClick={handleAddSubject} className="bg-slate-700 text-white p-1 hover:bg-slate-800"><Plus size={10}/></button>
              </div>
            </div>

          </div>

          {/* Right Area: Main Content */}
          <div className="flex-1 flex flex-col gap-2 overflow-hidden">
            
            {/* 🚀 Dashboard: Simulators 🚀 */}
            <div className="flex gap-2 shrink-0">
              
              {/* Section 2.5: Simulation Results */}
              <div className="flex-1 bg-slate-800 text-white border border-slate-700 shadow-sm p-3 flex flex-col justify-between gap-2 rounded-sm">
                <div className="text-[11px] font-bold text-slate-300 border-b border-slate-700 pb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1"><Gauge size={12} /> 진행량 시뮬레이터</span>
                  <span className="text-[9px] text-slate-400 font-normal">총 목표: {totalTimeH}시간</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <div className="bg-slate-700/50 p-2 border border-slate-600 rounded-sm flex flex-col gap-1 items-center justify-center">
                    <span className="text-[9px] text-slate-400">일평균 수업 시간</span>
                    <span className="text-[14px] font-black">{avgDailyMins} <span className="text-[9px] font-normal text-slate-400">분</span></span>
                  </div>
                  <div className="bg-slate-700/50 p-2 border border-slate-600 rounded-sm flex flex-col gap-1 items-center justify-center">
                    <span className="text-[9px] text-slate-400">일평균 Class 수</span>
                    <span className="text-[14px] font-black text-blue-300">{dailyClassCount} <span className="text-[9px] font-normal text-slate-400">CL</span></span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-700 p-2 mt-1 rounded-sm flex flex-col gap-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">총 수업 가능 일수:</span>
                    <span className="font-bold text-slate-200">{availableDays}일</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] border-t border-slate-800 pt-1.5">
                    <span className="text-slate-400">목표 달성 예상량:</span>
                    <span className={cn("font-black", isExactMatch ? "text-emerald-400" : "text-amber-400")}>{possibleProgress} <span className="text-[9px] font-normal opacity-70">/ {classMath.targetClassCount} CL</span></span>
                  </div>
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">오차 (미달성/초과):</span>
                    <span className={cn("font-black", isExactMatch ? "text-emerald-400" : "text-rose-400")}>
                      {isExactMatch ? `정확히 일치!` : minsDiff < 0 ? `${Math.abs(minsDiff)}분 (${(Math.abs(minsDiff)/classMath.classUnitMinutes).toFixed(1)} CL) 부족` : `${minsDiff}분 (${(minsDiff/classMath.classUnitMinutes).toFixed(1)} CL) 초과`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2.6: Reverse Calculations */}
              <div className="flex-1 bg-slate-800 text-white border border-slate-700 shadow-sm p-3 flex flex-col justify-between gap-2 rounded-sm">
                <div className="text-[11px] font-bold text-slate-300 border-b border-slate-700 pb-1.5 flex items-center gap-1">
                  <RefreshCw size={12} /> 역산 시뮬레이터 (REVERSE CALC)
                </div>

                {/* Interactive Custom Reverse Calc */}
                <div className="flex flex-col gap-2 mt-1">
                  <div className="flex items-center gap-1.5">
                    <select 
                      value={constraintType} 
                      onChange={e => setConstraintType(e.target.value as any)}
                      className="bg-slate-900 border border-slate-600 text-[10px] text-blue-300 p-1.5 outline-none rounded-sm"
                    >
                      <option value="days">총 수업일을</option>
                      <option value="endDate">목표 종료일을</option>
                      <option value="dailyMins">일일 수업을</option>
                      <option value="classUnit">1단위를</option>
                      <option value="targetClass">목표 클래스를</option>
                    </select>
                    <div className="flex items-center bg-slate-900 border border-slate-600 rounded-sm flex-1 p-0.5">
                      {constraintType === 'endDate' ? (
                        <input 
                          type="date" value={constraintEndDate} 
                          onChange={e => setConstraintEndDate(e.target.value)}
                          className="w-full bg-transparent text-[11px] text-white text-center outline-none p-1 font-bold"
                        />
                      ) : (
                        <input 
                          type="number" min={1} value={constraintValue} 
                          onChange={e => setConstraintValue(Number(e.target.value))}
                          className="w-full bg-transparent text-[11px] text-white text-center outline-none p-1 font-bold"
                        />
                      )}
                      <span className="text-[9px] text-slate-500 pr-2">{constraintType === 'endDate' ? '로' : constraintType === 'days' ? '일' : constraintType === 'targetClass' ? 'CL' : '분'}로</span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">고정 시</span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-1.5">
                    {customReverseResults.map((res, i) => (
                      <div key={i} className="bg-slate-900 border border-slate-700 p-2 rounded-sm flex flex-col gap-1 items-center justify-center text-center">
                        <span className="text-[8px] text-slate-500 leading-tight">{res.label}</span>
                        <span className={cn("text-[11px] font-bold leading-tight", res.status === 'ok' ? "text-emerald-400" : "text-amber-400")}>{res.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between items-center text-[10px] bg-slate-900 border border-slate-700 p-1.5 rounded-sm mt-1">
                  <span className="text-slate-400 flex items-center gap-1"><AlertCircle size={10}/> 현재 설정값 대비 필요량 (단위: {classMath.classUnitMinutes}분)</span>
                </div>
              </div>

            </div>

            {/* Matrix Container */}
            <div className="flex-1 bg-white border border-slate-300 overflow-auto flex flex-col relative shadow-sm">
            {matrix.length === 0 && (
              <div className="flex-1 flex items-center justify-center text-slate-400 font-bold">
                설정된 기간과 요일에 해당하는 날짜가 없습니다.
              </div>
            )}
            {matrix.map((roomDays, rIdx) => (
              <div key={rIdx} className="border-b-4 border-slate-400 last:border-0 flex flex-col min-w-max">
                <div className="bg-slate-100 text-[11px] font-bold text-slate-800 px-2 py-1.5 border-b border-slate-300 flex items-center justify-between sticky left-0 z-20 shadow-[1px_0_0_0_#cbd5e1]">
                  <div className="flex items-center gap-2">
                    <MapPin size={12} className="text-slate-500"/>
                    <span>강의실 {rIdx + 1} (ROOM {rIdx + 1})</span>
                  </div>
                </div>
                
                <div className="flex divide-x divide-slate-300 bg-white">
                  <div className="w-20 shrink-0 flex flex-col text-[9px] font-bold text-slate-500 bg-slate-50 text-center divide-y divide-slate-200 border-r border-slate-300 sticky left-0 z-10 shadow-[1px_0_0_0_#cbd5e1]">
                    <div className="h-8 flex items-center justify-center border-b border-slate-300 bg-slate-100">시간 \ 날짜</div>
                    {roomDays[0]?.map((slot, sIdx) => (
                      <div key={sIdx} className="flex-1 py-1 flex flex-col justify-center gap-0.5 h-[80px]">
                        <span className="text-[8px] opacity-60">교시 {sIdx + 1}</span>
                        <span className="text-slate-800">{slot.startTime}</span>
                        <span className="text-slate-400">{slot.endTime}</span>
                      </div>
                    ))}
                  </div>

                  {roomDays.map((roundSlots, roundIdx) => {
                    const date = calculatedDates[roundIdx];
                    const dateStr = date ? `${date.getMonth() + 1}/${date.getDate()} (${DAYS_MAP[date.getDay()]})` : "";
                    
                    return (
                      <div key={roundIdx} className="w-40 shrink-0 flex flex-col divide-y divide-slate-200">
                        <div className="h-8 bg-slate-50 border-b border-slate-300 text-[10px] flex flex-col items-center justify-center group relative text-slate-700 leading-tight">
                          <span className="font-black text-slate-900">{roundIdx + 1}차수</span>
                          <span className="text-[8px] opacity-70">{dateStr}</span>
                        </div>
                        {roundSlots.map((slot, sIdx) => {
                          const isConflict = conflicts.has(slot.id);

                          // Disabled padding slot (this day has fewer periods than another day)
                          if (slot.disabled) {
                            return (
                              <div key={slot.id} className="flex-1 h-[80px] bg-slate-100 border-b border-slate-200 flex items-center justify-center" style={{backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(0,0,0,0.04) 4px, rgba(0,0,0,0.04) 8px)'}}>
                                <span className="text-[8px] text-slate-400 font-bold">—</span>
                              </div>
                            );
                          }

                          return (
                            <div 
                              key={slot.id} 
                              className={cn(
                                "flex-1 p-1 flex flex-col border-b border-slate-100 last:border-0 relative group/slot h-[80px]",
                                getSlotStyle(slot.type, isConflict)
                              )}
                            >
                              <div className="flex items-center justify-between mb-0.5 relative z-20">
                                <span className={cn("text-[8px] font-bold uppercase tracking-tighter px-0.5 rounded opacity-70")}>
                                  {slot.type}
                                </span>
                                
                                {isConflict && (
                                  <div className="absolute -top-1 -right-1 bg-red-600 text-white text-[8px] px-1 py-0.5 rounded shadow-sm animate-pulse flex items-center gap-0.5 z-30" title="강사 중복 배정 (동시간대)">
                                    <AlertCircle size={8}/> 충돌
                                  </div>
                                )}
                                
                                {slot.subjectId && slot.subjectId !== "s-break" && (
                                  <button 
                                    onClick={() => fillRight(rIdx, roundIdx, sIdx)} 
                                    className="opacity-0 group-hover/slot:opacity-100 text-indigo-500 hover:bg-indigo-100 rounded px-1 flex items-center gap-0.5 text-[8px]"
                                    title="이후 모든 차수에 같은 과목/강사 채우기 (Auto-fill Right)"
                                  >
                                    채우기<ArrowRight size={8}/>
                                  </button>
                                )}
                              </div>

                              <select 
                                value={slot.subjectId}
                                onChange={(e) => updateSlot(rIdx, roundIdx, sIdx, "subjectId", e.target.value)}
                                className="text-[10px] font-bold leading-tight truncate bg-transparent outline-none w-full hover:bg-black/5 px-0.5 rounded cursor-pointer relative z-20"
                              >
                                <option value="">-- 과목 선택 --</option>
                                <option value="s-break">Break / Lunch</option>
                                {ALL_SUBJECTS.filter(s => s !== "Break").map(cat => {
                                  const defs = subjectDefs.filter(s => s.category === cat);
                                  if (defs.length === 0) return null;
                                  return (
                                    <optgroup key={cat} label={cat}>
                                      {defs.map(sub => (
                                        <option key={sub.id} value={sub.id}>{sub.isMandatory ? '★ ' : ''}{sub.name}</option>
                                      ))}
                                    </optgroup>
                                  );
                                })}
                              </select>

                              <div className="flex items-center gap-1 mt-auto bg-white/50 border border-slate-200 px-1 py-0.5 rounded relative z-20 focus-within:border-indigo-400 focus-within:bg-white">
                                <User size={8} className={isConflict ? "text-red-500" : "text-slate-400"}/>
                                <input 
                                  value={slot.lecturerName}
                                  onChange={(e) => updateSlot(rIdx, roundIdx, sIdx, "lecturerName", e.target.value)}
                                  placeholder="강사 배정"
                                  className={cn("text-[9px] bg-transparent outline-none w-full", isConflict && "text-red-700 font-bold")}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      ) : (
        /* High-Density Board Area */
        <div className="flex-1 flex gap-2 overflow-hidden">
          {/* Left Col: Post List */}
          <div className="w-72 flex flex-col shrink-0 overflow-hidden bg-white border border-slate-300 shadow-sm">
            <div className="h-7 bg-slate-100 border-b border-slate-300 flex items-center justify-between px-2 shrink-0">
              <span className="font-bold text-[10px] text-slate-700 flex items-center gap-1">
                <MessageSquare size={10}/> 문서 및 이슈 목록
              </span>
              <button className="bg-indigo-600 text-white px-2 py-0.5 rounded-sm text-[9px] font-bold hover:bg-indigo-700 flex items-center gap-0.5">
                <Plus size={8}/> 새 글
              </button>
            </div>
            <div className="flex-1 overflow-y-auto flex flex-col">
              {MOCK_POSTS.map(p => (
                <button 
                  key={p.id} 
                  onClick={() => setSelectedPost(p)}
                  className={cn(
                    "p-1.5 border-b border-slate-200 text-left hover:bg-slate-50 flex flex-col gap-1 transition-none", 
                    selectedPost?.id === p.id ? "bg-indigo-50 border-l-2 border-l-indigo-600" : "bg-white border-l-2 border-l-transparent"
                  )}
                >
                  <div className="flex items-center gap-1">
                    <span className={cn(
                      "px-1 py-0.5 text-[8px] font-bold border rounded-sm shrink-0",
                      p.type === 'announcement' ? "bg-rose-50 border-rose-200 text-rose-700" : p.type === 'document' ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-indigo-50 border-indigo-200 text-indigo-700"
                    )}>
                      {p.type.substring(0,3).toUpperCase()}
                    </span>
                    <span className={cn("font-bold text-[10px] truncate flex-1", selectedPost?.id === p.id ? "text-indigo-800" : "text-slate-700")}>{p.title}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] text-slate-500 pl-1">
                    <span className="flex items-center gap-0.5"><User size={8}/> {p.author}</span>
                    <span>{p.createdAt} (댓 {p.comments})</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Col: Detail View */}
          <div className="flex-1 flex flex-col bg-white border border-slate-300 shadow-sm overflow-hidden">
            {selectedPost ? (
              <div className="flex flex-col h-full">
                <div className="h-7 bg-slate-100 border-b border-slate-300 flex items-center px-2 shrink-0">
                  <span className="font-bold text-[10px] text-slate-700 flex items-center gap-1">
                    <FileText size={10}/> 문서 상세 내용
                  </span>
                </div>
                
                <div className="flex flex-col p-2 gap-2 flex-1 overflow-y-auto">
                  {/* Header Info Grid */}
                  <div className="border border-slate-300 flex flex-col bg-slate-50 shrink-0">
                    <div className="flex border-b border-slate-200">
                      <div className="w-16 bg-slate-200 border-r border-slate-200 text-[9px] font-bold text-slate-600 p-1 flex items-center">제목</div>
                      <div className="flex-1 p-1 text-[10px] font-bold text-slate-800">{selectedPost.title}</div>
                      <div className="w-16 bg-slate-200 border-x border-slate-200 text-[9px] font-bold text-slate-600 p-1 flex items-center">분류</div>
                      <div className="w-20 p-1 text-[9px] font-bold text-center flex items-center justify-center">
                        <span className={cn(
                          selectedPost.type === 'announcement' ? "text-rose-600" : selectedPost.type === 'document' ? "text-amber-600" : "text-indigo-600"
                        )}>{selectedPost.type.toUpperCase()}</span>
                      </div>
                    </div>
                    <div className="flex">
                      <div className="w-16 bg-slate-200 border-r border-slate-200 text-[9px] font-bold text-slate-600 p-1 flex items-center">작성자</div>
                      <div className="flex-1 p-1 text-[9px] text-slate-700 flex items-center">{selectedPost.author}</div>
                      <div className="w-16 bg-slate-200 border-x border-slate-200 text-[9px] font-bold text-slate-600 p-1 flex items-center">등록일</div>
                      <div className="w-20 p-1 text-[9px] text-slate-700 text-center flex items-center justify-center">{selectedPost.createdAt}</div>
                    </div>
                  </div>
                  
                  {/* Content Area */}
                  <div className="flex-1 border border-slate-300 bg-white p-2 text-[10px] text-slate-800 whitespace-pre-wrap leading-snug">
                    {selectedPost.content}
                  </div>
                  
                  {/* Compact Comments Area */}
                  <div className="border border-slate-300 bg-slate-50 flex flex-col shrink-0">
                    <div className="bg-slate-200 border-b border-slate-300 p-1 flex items-center gap-1 text-[9px] font-bold text-slate-700">
                      <MessageSquare size={10}/> 의견 및 진행상황 ({selectedPost.comments})
                    </div>
                    <div className="p-1 flex flex-col gap-1">
                      <div className="flex items-start gap-1">
                        <div className="w-8 h-8 bg-indigo-600 text-white font-bold text-[8px] flex items-center justify-center shrink-0 border border-indigo-700">ME</div>
                        <div className="flex-1 flex flex-col border border-slate-300 bg-white">
                          <textarea 
                            placeholder="내용 입력..." 
                            className="w-full bg-transparent p-1 text-[9px] outline-none min-h-[30px] resize-none" 
                          />
                          <div className="border-t border-slate-200 bg-slate-100 flex justify-end p-0.5">
                            <button className="bg-slate-700 text-white px-2 py-0.5 text-[8px] font-bold hover:bg-slate-800 border border-slate-800">등록</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2 bg-slate-50">
                <FileText size={24} className="opacity-30"/>
                <span className="font-bold text-[10px]">문서를 선택하세요</span>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Datalists */}
      <datalist id="lecturer-list">
        {instructors.map(inst => (
          <option key={inst.id} value={inst.name} />
        ))}
      </datalist>

      {/* Export Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white max-w-2xl w-full rounded-md shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-blue-100 text-blue-600 flex items-center justify-center">
                  <FileText size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-slate-800 text-[13px]">상세 요약 리포트 (Word)</span>
                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">curriculum summary report</span>
                </div>
              </div>
              <button onClick={() => setIsPreviewOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={16}/></button>
            </div>

            <div className="p-4 overflow-y-auto custom-scrollbar flex flex-col gap-4 text-[11px]">
              {/* Global Summary */}
              <div className="bg-slate-50 border border-slate-200 p-3 rounded flex flex-col gap-2">
                 <h4 className="font-bold text-[12px] text-slate-800 border-b border-slate-200 pb-1 mb-1 flex items-center gap-1"><Calendar size={12}/> 전체 커리큘럼 개요</h4>
                 <div className="grid grid-cols-2 gap-2">
                   <div className="flex justify-between border-b border-slate-200 pb-1"><span className="text-slate-500">운영 기간:</span> <span className="font-bold">{courseInfo.startDate} ~ {courseInfo.endDate}</span></div>
                   <div className="flex justify-between border-b border-slate-200 pb-1"><span className="text-slate-500">총 운영 일수:</span> <span className="font-bold">{calculatedDates.length}일</span></div>
                   <div className="flex justify-between border-b border-slate-200 pb-1"><span className="text-slate-500">목표 클래스 (1CL={classMath.classUnitMinutes}분):</span> <span className="font-bold text-indigo-600">{classMath.targetClassCount} CL</span></div>
                   <div className="flex justify-between border-b border-slate-200 pb-1"><span className="text-slate-500">예상 달성량:</span> <span className="font-bold text-emerald-600">{(calculatedDates.length * avgDailyMins / classMath.classUnitMinutes).toFixed(1)} CL</span></div>
                 </div>
              </div>

              {/* Per-Day Schedules */}
              <h4 className="font-bold text-[12px] text-slate-800 mt-2 border-b border-slate-200 pb-1 flex items-center gap-1"><Clock size={12}/> 요일별 시간표 상세</h4>
              {timeSettings.selectedDays.map(day => {
                 const sched = timeSettings.daySchedules[day] || DEFAULT_DAY_SCHEDULE;
                 let t = timeSettings.startTime;
                 let totalMins = 0;
                 return (
                   <div key={day} className="border border-slate-200 rounded overflow-hidden">
                     <div className="bg-slate-100 p-2 font-bold text-slate-700">{day}요일 일정</div>
                     <table className="w-full text-left border-collapse">
                       <thead>
                         <tr className="bg-slate-50 text-[9px] text-slate-400">
                           <th className="p-1.5 border-b border-slate-200">교시</th>
                           <th className="p-1.5 border-b border-slate-200 text-center">시간</th>
                           <th className="p-1.5 border-b border-slate-200 text-right">진행 시간</th>
                         </tr>
                       </thead>
                       <tbody>
                         {sched.periods.map((p, idx) => {
                           const isLunchAfter = sched.lunchAfterPeriod > 0 && (idx + 1) === sched.lunchAfterPeriod;
                           const start = t;
                           const end = addMinutes(start, p.duration);
                           totalMins += p.duration;
                           t = end;
                           const ret = [
                             <tr key={`p-${idx}`} className="border-b border-slate-100">
                               <td className="p-1.5 font-bold">{idx + 1}교시</td>
                               <td className="p-1.5 text-center font-mono">{start} ~ {end}</td>
                               <td className="p-1.5 text-right font-bold text-slate-600">{p.duration}분</td>
                             </tr>
                           ];
                           if (isLunchAfter) {
                              const lEnd = addMinutes(t, sched.lunchDuration);
                              ret.push(
                                <tr key={`l-${idx}`} className="border-b border-slate-100 bg-orange-50/50">
                                  <td className="p-1.5 font-bold text-orange-600 italic">🍱 점심시간</td>
                                  <td className="p-1.5 text-center font-mono text-orange-600/80">{t} ~ {lEnd}</td>
                                  <td className="p-1.5 text-right font-bold text-orange-500">{sched.lunchDuration}분</td>
                                </tr>
                              );
                              t = lEnd;
                           } else if (idx < sched.periods.length - 1 && p.breakAfter > 0) {
                              const bEnd = addMinutes(t, p.breakAfter);
                              ret.push(
                                <tr key={`b-${idx}`} className="border-b border-slate-100 bg-slate-50">
                                  <td className="p-1.5 font-bold text-slate-400 italic">휴식</td>
                                  <td className="p-1.5 text-center font-mono text-slate-400">—</td>
                                  <td className="p-1.5 text-right font-bold text-slate-400">{p.breakAfter}분</td>
                                </tr>
                              );
                              t = bEnd;
                           }
                           return ret;
                         })}
                       </tbody>
                     </table>
                     <div className="bg-slate-50 p-1.5 text-[9px] text-right font-bold border-t border-slate-200 text-slate-500">
                       일일 총 수업: {totalMins}분 / 하루 종료 시간: {t}
                     </div>
                   </div>
                 );
              })}
            </div>
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button onClick={() => setIsPreviewOpen(false)} className="px-4 py-1.5 border border-slate-300 rounded font-bold hover:bg-slate-100 text-slate-600">닫기</button>
              <button onClick={() => { alert('실제 Word 파일 (.docx) 다운로드 및 파싱은 서버 연동(백엔드)이 필요합니다.'); setIsPreviewOpen(false); }} className="px-4 py-1.5 bg-blue-600 text-white rounded font-bold hover:bg-blue-700 shadow flex items-center gap-1">
                <Download size={12}/> Word 다운로드
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
