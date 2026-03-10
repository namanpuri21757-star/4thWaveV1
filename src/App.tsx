/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Briefcase, 
  Activity, 
  ArrowRight, 
  AlertCircle,
  Info,
  ChevronRight,
  BarChart3
} from 'lucide-react';

// === TYPES & CONSTANTS ===

type TaskProfile = 'Routine Cognitive' | 'Relational' | 'Judgment' | 'Mixed';

interface Sector {
  id: string;
  name: string;
  icon: string;
  taskProfile: TaskProfile;
  taskLevel: 'High' | 'Medium' | 'Low' | 'Transitional';
  startingEmployment: number;
  startingWage: number;
  substitutionCoeff: number;
  complementCoeff: number;
  color: string;
}

const SECTORS: Sector[] = [
  { 
    id: 'finance', 
    name: 'Financial Services', 
    icon: '🏦', 
    taskProfile: 'Routine Cognitive', 
    taskLevel: 'High', 
    startingEmployment: 18, 
    startingWage: 142, 
    substitutionCoeff: 0.85, 
    complementCoeff: 0.10,
    color: 'var(--color-blue-accent)'
  },
  { 
    id: 'healthcare', 
    name: 'Healthcare', 
    icon: '🏥', 
    taskProfile: 'Relational', 
    taskLevel: 'High', 
    startingEmployment: 22, 
    startingWage: 118, 
    substitutionCoeff: 0.12, 
    complementCoeff: 0.75,
    color: 'var(--color-green-accent)'
  },
  { 
    id: 'logistics', 
    name: 'Logistics & Supply Chain', 
    icon: '📦', 
    taskProfile: 'Routine Cognitive', 
    taskLevel: 'Medium', 
    startingEmployment: 20, 
    startingWage: 88, 
    substitutionCoeff: 0.70, 
    complementCoeff: 0.15,
    color: 'var(--color-blue-accent)'
  },
  { 
    id: 'education', 
    name: 'Education', 
    icon: '🎓', 
    taskProfile: 'Judgment', 
    taskLevel: 'Transitional', 
    startingEmployment: 16, 
    startingWage: 95, 
    substitutionCoeff: 0.25, 
    complementCoeff: 0.60,
    color: 'var(--color-amber-accent)'
  },
  { 
    id: 'professional', 
    name: 'Professional Services', 
    icon: '⚙️', 
    taskProfile: 'Mixed', 
    taskLevel: 'Transitional', 
    startingEmployment: 24, 
    startingWage: 125, 
    substitutionCoeff: 0.50, 
    complementCoeff: 0.40,
    color: 'var(--color-amber-accent)'
  }
];

interface EconomicEvent {
  id: string;
  headline: string;
  description: string;
  type: 'SUBSTITUTION EFFECT' | 'COMPLEMENT EFFECT' | 'POLICY SHOCK';
  apply: (state: SimState) => SimState;
}

const EVENT_POOL: EconomicEvent[] = [
  {
    id: 'llm_reasoning',
    headline: "Breakthrough in LLM reasoning — legal document review fully automatable.",
    description: "Advanced models can now parse complex legal nuance, reducing the need for junior associates.",
    type: 'SUBSTITUTION EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.finance.substitutionCoeff += 0.05;
      next.sectorStats.professional.substitutionCoeff += 0.05;
      return next;
    }
  },
  {
    id: 'aging_pop',
    headline: "Aging population drives healthcare demand surge.",
    description: "A demographic shift increases the premium on human-centric care and complex diagnostics.",
    type: 'COMPLEMENT EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.healthcare.complementCoeff += 0.08;
      return next;
    }
  },
  {
    id: 'ai_warehouse',
    headline: "Logistics startup deploys AI warehouse management in 40 cities.",
    description: "Autonomous picking and sorting systems reach critical mass in urban hubs.",
    type: 'SUBSTITUTION EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.logistics.substitutionCoeff += 0.06;
      return next;
    }
  },
  {
    id: 'teacher_shortage',
    headline: "Teacher shortage worsens — districts desperate for human instructors.",
    description: "The relational value of in-person teaching spikes as digital-only solutions face backlash.",
    type: 'COMPLEMENT EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.education.complementCoeff += 0.05;
      return next;
    }
  },
  {
    id: 'interest_rates',
    headline: "Interest rate rise slows AI capex across all sectors.",
    description: "Higher borrowing costs temporarily dampen the pace of capital-labor substitution.",
    type: 'POLICY SHOCK',
    apply: (s) => {
      const next = { ...s };
      Object.keys(next.deployments).forEach(k => {
        next.deployments[k] = Math.max(0, next.deployments[k] - 0.1);
      });
      return next;
    }
  },
  {
    id: 'ai_tutoring',
    headline: "AI tutoring apps replace 12% of adjunct faculty positions.",
    description: "Standardized course delivery is increasingly handled by generative systems.",
    type: 'SUBSTITUTION EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.education.substitutionCoeff += 0.07;
      return next;
    }
  },
  {
    id: 'eu_reg',
    headline: "New EU regulation requires human review of all AI financial decisions.",
    description: "Policy friction slows the automation of high-stakes financial judgments.",
    type: 'POLICY SHOCK',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.finance.substitutionCoeff -= 0.06;
      return next;
    }
  },
  {
    id: 'goldman_cut',
    headline: "Goldman Sachs reports 40% headcount reduction in junior analyst roles.",
    description: "The entry-level professional pipeline is structurally altered by automated workflows.",
    type: 'SUBSTITUTION EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.professional.employmentShare -= 1.5;
      return next;
    }
  },
  {
    id: 'ubi_pilot',
    headline: "Universal Basic Income pilot launched in 3 states.",
    description: "Direct transfers begin to decouple survival from labor market participation.",
    type: 'POLICY SHOCK',
    apply: (s) => {
      const next = { ...s };
      next.giniGrowthPaused = true;
      return next;
    }
  },
  {
    id: 'remote_work',
    headline: "Remote work normalization increases demand for relational management.",
    description: "The 'soft' skills of coordination and trust become the primary bottleneck for productivity.",
    type: 'COMPLEMENT EFFECT',
    apply: (s) => {
      const next = { ...s };
      next.sectorStats.healthcare.complementCoeff += 0.04;
      next.sectorStats.education.complementCoeff += 0.04;
      return next;
    }
  }
];

interface SectorStat {
  employmentShare: number;
  wageIndex: number;
  substitutionCoeff: number;
  complementCoeff: number;
  history: { employment: number; wage: number }[];
}

interface SimState {
  year: number;
  laborShare: number;
  gini: number;
  aggregateEmployment: number;
  capitalEfficiency: number;
  deployments: Record<string, number>;
  sectorStats: Record<string, SectorStat>;
  history: {
    laborShare: number[];
    gini: number[];
    wages: Record<string, number[]>;
  };
  activeEvent: EconomicEvent | null;
  giniGrowthPaused: boolean;
}

const INITIAL_STATE: SimState = {
  year: 0,
  laborShare: 58,
  gini: 0.39,
  aggregateEmployment: 100,
  capitalEfficiency: 20,
  deployments: SECTORS.reduce((acc, s) => ({ ...acc, [s.id]: 0.2 }), {}),
  sectorStats: SECTORS.reduce((acc, s) => ({
    ...acc,
    [s.id]: {
      employmentShare: s.startingEmployment,
      wageIndex: s.startingWage,
      substitutionCoeff: s.substitutionCoeff,
      complementCoeff: s.complementCoeff,
      history: [{ employment: s.startingEmployment, wage: s.startingWage }]
    }
  }), {}),
  history: {
    laborShare: [58],
    gini: [0.39],
    wages: SECTORS.reduce((acc, s) => ({ ...acc, [s.id]: [s.startingWage] }), {})
  },
  activeEvent: null,
  giniGrowthPaused: false
};

// === COMPONENTS ===

const ProgressBar = ({ progress }: { progress: number }) => (
  <div className="progress-bar" style={{ width: `${progress}%` }} />
);

const MetricTile = ({ label, value, subValue, colorClass, trend }: any) => {
  return (
    <div className="metric-tile">
      <span className="text-text-secondary text-[10px] mono uppercase tracking-wider">{label}</span>
      <div className="flex items-baseline gap-2">
        <span className={`text-2xl mono font-bold ${colorClass}`}>{value}</span>
        {trend && (
          <span className={`text-[10px] mono ${trend > 0 ? 'text-green-accent' : 'text-red-accent'}`}>
            {trend > 0 ? '↑' : '↓'}{Math.abs(trend).toFixed(1)}
          </span>
        )}
      </div>
      {subValue && <div className="mt-2">{subValue}</div>}
    </div>
  );
};

const Sparkline = ({ data, color }: { data: number[], color: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (data.length < 2) return;

    const min = Math.min(...data) * 0.9;
    const max = Math.max(...data) * 1.1;
    const range = max - min;

    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';

    data.forEach((val, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  }, [data, color]);

  return <canvas ref={canvasRef} width={80} height={30} className="opacity-80" />;
};

const SectorRow = ({ sector, stats }: { sector: Sector, stats: SectorStat }) => {
  const wageTrend = stats.history.length > 1 
    ? stats.wageIndex - stats.history[stats.history.length - 2].wage 
    : 0;

  return (
    <div className="grid grid-cols-[1fr_2fr_1fr_80px] items-center gap-4 py-3 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-2">
        <span className="text-lg">{sector.icon}</span>
        <div className="flex flex-col">
          <span className="text-xs font-bold leading-tight">{sector.name}</span>
          <span className="text-[9px] mono text-text-secondary">{sector.taskProfile}</span>
        </div>
      </div>
      
      <div className="relative h-4 bg-border/30 overflow-hidden">
        <motion.div 
          className="absolute inset-y-0 left-0 bg-gold/40"
          initial={{ width: 0 }}
          animate={{ width: `${(stats.employmentShare / 25) * 100}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
        <span className="absolute inset-0 flex items-center px-2 text-[9px] mono text-text-primary z-10">
          {stats.employmentShare.toFixed(1)}% SHARE
        </span>
      </div>

      <div className="flex flex-col items-end">
        <span className={`text-sm mono font-bold ${wageTrend >= 0 ? 'text-green-accent' : 'text-red-accent'}`}>
          {stats.wageIndex.toFixed(0)}
        </span>
        <span className="text-[8px] mono text-text-secondary uppercase">Wage Index</span>
      </div>

      <Sparkline data={stats.history.map(h => h.wage)} color={wageTrend >= 0 ? 'var(--color-green-accent)' : 'var(--color-red-accent)'} />
    </div>
  );
};

// === MAIN APP ===

export default function App() {
  const [screen, setScreen] = useState<1 | 2 | 3 | 4>(1);
  const [simState, setSimState] = useState<SimState>(INITIAL_STATE);
  const [eventQueue, setEventQueue] = useState<EconomicEvent[]>([]);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [openingTextIndex, setOpeningTextIndex] = useState(0);
  const [showEnterButton, setShowEnterButton] = useState(false);

  const openingSentences = [
    "Every major economic disruption follows the same pattern.",
    "A technology makes something abundant that was once scarce.",
    "The people who built their lives around that scarcity have to rebuild.",
    "You are inside one of those moments right now."
  ];

  // Screen 1: Typewriter logic
  useEffect(() => {
    if (screen !== 1) return;
    
    let currentSentence = 0;
    const timeouts: any[] = [];

    const revealSentence = (idx: number) => {
      if (idx >= openingSentences.length) {
        timeouts.push(setTimeout(() => setShowEnterButton(true), 1000));
        return;
      }

      setOpeningTextIndex(idx + 1);
      const delay = idx === 2 ? 800 : 600;
      timeouts.push(setTimeout(() => revealSentence(idx + 1), delay + 500));
    };

    revealSentence(0);
    return () => timeouts.forEach(clearTimeout);
  }, [screen]);

  // Economic Logic
  const advanceYear = () => {
    if (simState.year >= 10 || isAdvancing) return;
    
    setIsAdvancing(true);
    
    // Pick a random event if not already picked
    let event: EconomicEvent | null = null;
    if (eventQueue.length < 10) {
      const available = EVENT_POOL.filter(e => !eventQueue.find(eq => eq.id === e.id));
      if (available.length > 0) {
        event = available[Math.floor(Math.random() * available.length)];
        setEventQueue(prev => [...prev, event!]);
      }
    }

    setSimState(prev => ({ ...prev, activeEvent: event }));

    // Wait for event card to show
    setTimeout(() => {
      setSimState(prev => {
        let next = { ...prev };
        
        // Apply event effects if any
        if (next.activeEvent) {
          next = next.activeEvent.apply(next);
        }

        const nextSectorStats = { ...next.sectorStats };
        let totalWeightedSubstitution = 0;
        let totalEmployment = 0;
        let maxWage = -Infinity;
        let minWage = Infinity;

        SECTORS.forEach(s => {
          const stats = nextSectorStats[s.id];
          const D = next.deployments[s.id];
          const S = stats.substitutionCoeff;
          const C = stats.complementCoeff;
          const noise = (Math.random() * 0.01 - 0.005);

          const empChange = (-S * D * 0.08) + (C * D * 0.03) + noise;
          const wageChange = (-S * D * 0.06) + (C * D * 0.09) + noise;

          stats.employmentShare = Math.max(2, stats.employmentShare + empChange);
          stats.wageIndex = Math.max(40, stats.wageIndex + (stats.wageIndex * wageChange));
          
          stats.history.push({ employment: stats.employmentShare, wage: stats.wageIndex });
          next.history.wages[s.id].push(stats.wageIndex);

          totalWeightedSubstitution += (S * D * (stats.employmentShare / 100));
          totalEmployment += stats.employmentShare;
          
          if (stats.wageIndex > maxWage) maxWage = stats.wageIndex;
          if (stats.wageIndex < minWage) minWage = stats.wageIndex;
        });

        next.year += 1;
        next.aggregateEmployment = totalEmployment;
        next.laborShare = Math.max(30, next.laborShare - (totalWeightedSubstitution * 1.5));
        
        if (!next.giniGrowthPaused) {
          if (maxWage - minWage > 40) {
            next.gini = Math.min(1, next.gini + 0.008);
          }
        }

        next.capitalEfficiency = (Object.values(next.deployments).reduce((a, b) => a + b, 0) / 5) * 100 + (next.year * 2);
        
        next.history.laborShare.push(next.laborShare);
        next.history.gini.push(next.gini);
        
        next.activeEvent = null;
        next.giniGrowthPaused = false;
        
        return next;
      });
      setIsAdvancing(false);
    }, 5000);
  };

  const resetSim = () => {
    setSimState(INITIAL_STATE);
    setEventQueue([]);
    setScreen(1);
    setOpeningTextIndex(0);
    setShowEnterButton(false);
  };

  // Progress Calculation
  const progress = useMemo(() => {
    if (screen === 1) return 0;
    if (screen === 2) return 25 + (simState.year / 10) * 50;
    if (screen === 3) return 85;
    return 100;
  }, [screen, simState.year]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
      <ProgressBar progress={progress} />

      <AnimatePresence mode="wait">
        {/* === SCREEN 1: OPENING === */}
        {screen === 1 && (
          <motion.div 
            key="screen1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-3xl w-full text-center space-y-12"
          >
            <div className="space-y-6">
              {openingSentences.map((s, i) => (
                <motion.p 
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: openingTextIndex > i ? 1 : 0 }}
                  transition={{ duration: 0.8 }}
                  className="text-2xl md:text-3xl font-serif italic text-text-primary"
                >
                  {s}
                </motion.p>
              ))}
            </div>

            {showEnterButton && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center gap-4 pt-8"
              >
                <button 
                  onClick={() => setScreen(2)}
                  className="btn-primary flex items-center gap-3"
                >
                  Enter the Simulation <ArrowRight size={18} />
                </button>
                <span className="text-text-secondary text-xs mono uppercase tracking-widest">
                  A simulation of capital-labor substitution under AI adoption
                </span>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* === SCREEN 2: SIMULATION === */}
        {screen === 2 && (
          <motion.div 
            key="screen2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-6xl flex flex-col gap-8"
          >
            {/* Top Dashboard */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricTile 
                label="Labor Share of Output" 
                value={`${simState.laborShare.toFixed(1)}%`}
                trend={simState.history.laborShare.length > 1 ? simState.laborShare - simState.history.laborShare[simState.history.laborShare.length - 2] : 0}
                colorClass={simState.laborShare > 50 ? 'text-green-accent' : simState.laborShare > 40 ? 'text-amber-accent' : 'text-red-accent'}
                subValue={
                  <div className="w-full h-1 bg-border/50">
                    <div className={`h-full transition-all duration-500 ${simState.laborShare > 50 ? 'bg-green-accent' : simState.laborShare > 40 ? 'bg-amber-accent' : 'bg-red-accent'}`} style={{ width: `${simState.laborShare}%` }} />
                  </div>
                }
              />
              <MetricTile 
                label="Wage Inequality (Gini)" 
                value={simState.gini.toFixed(3)}
                trend={simState.history.gini.length > 1 ? simState.gini - simState.history.gini[simState.history.gini.length - 2] : 0}
                colorClass={simState.gini < 0.42 ? 'text-green-accent' : simState.gini < 0.52 ? 'text-amber-accent' : 'text-red-accent'}
              />
              <MetricTile 
                label="Aggregate Employment" 
                value={`${simState.aggregateEmployment.toFixed(1)}%`}
                colorClass="text-text-primary"
              />
              <MetricTile 
                label="Capital Efficiency Index" 
                value={simState.capitalEfficiency.toFixed(0)}
                colorClass="text-gold"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-8">
              {/* Left: Controls */}
              <div className="space-y-4">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="text-xl uppercase tracking-tighter">Sector Controls</h2>
                  <span className="mono text-xs text-gold">Year {simState.year} of 10</span>
                </div>
                
                {SECTORS.map(s => (
                  <div key={s.id} className="card space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{s.icon}</span>
                        <span className="font-bold text-sm tracking-tight">{s.name}</span>
                      </div>
                      <span className={`px-2 py-0.5 text-[8px] mono font-bold uppercase rounded-sm`} style={{ backgroundColor: s.color, color: '#000' }}>
                        {s.taskProfile}
                      </span>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] mono text-text-secondary uppercase">
                        <span>Deployment Rate</span>
                        <span className="text-gold">{(simState.deployments[s.id] * 100).toFixed(0)}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" 
                        max="1" 
                        step="0.05" 
                        value={simState.deployments[s.id]}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setSimState(prev => ({
                            ...prev,
                            deployments: { ...prev.deployments, [s.id]: val }
                          }));
                        }}
                        className="w-full"
                        aria-label={`AI Capital Deployment Rate for ${s.name}`}
                      />
                      <div className="flex justify-between text-[8px] mono text-text-secondary/50">
                        <span>GRADUAL</span>
                        <span>ACCELERATED</span>
                        <span>RAPID</span>
                      </div>
                    </div>
                  </div>
                ))}

                <button 
                  onClick={advanceYear}
                  disabled={isAdvancing || simState.year >= 10}
                  className="w-full btn-primary mt-4 flex justify-center items-center gap-2"
                >
                  {simState.year < 10 ? (
                    <>Advance Year <ChevronRight size={18} /></>
                  ) : (
                    <>See Your Results <BarChart3 size={18} /></>
                  )}
                </button>
                {simState.year === 10 && (
                  <button 
                    onClick={() => setScreen(3)}
                    className="w-full btn-primary bg-gold-dim hover:bg-gold mt-2"
                  >
                    Generate Report
                  </button>
                )}
              </div>

              {/* Right: Live Data */}
              <div className="space-y-6">
                <div className="card">
                  <h3 className="text-sm mono uppercase text-text-secondary mb-4 border-b border-border pb-2">Economic Sector Performance</h3>
                  <div className="space-y-1">
                    {SECTORS.map(s => (
                      <SectorRow key={s.id} sector={s} stats={simState.sectorStats[s.id]} />
                    ))}
                  </div>
                </div>

                {/* Event Card */}
                <AnimatePresence>
                  {simState.activeEvent && (
                    <motion.div 
                      initial={{ x: 100, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      exit={{ x: -100, opacity: 0 }}
                      className="card border-gold/50 bg-surface-raised relative overflow-hidden"
                    >
                      <div className="absolute top-0 left-0 w-1 h-full bg-gold" />
                      <div className="flex gap-4">
                        <div className="p-2 bg-gold/10 rounded-full h-fit">
                          <AlertCircle className="text-gold" size={24} />
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] mono font-bold text-gold uppercase tracking-widest">Market Signal</span>
                            <span className={`text-[9px] mono px-2 py-0.5 rounded-sm ${
                              simState.activeEvent.type === 'SUBSTITUTION EFFECT' ? 'bg-red-accent/20 text-red-accent' :
                              simState.activeEvent.type === 'COMPLEMENT EFFECT' ? 'bg-green-accent/20 text-green-accent' :
                              'bg-amber-accent/20 text-amber-accent'
                            }`}>
                              {simState.activeEvent.type}
                            </span>
                          </div>
                          <h4 className="text-lg font-bold leading-tight">{simState.activeEvent.headline}</h4>
                          <p className="text-sm text-text-secondary italic">{simState.activeEvent.description}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {!simState.activeEvent && simState.year > 0 && (
                  <div className="text-center p-8 border border-dashed border-border opacity-30">
                    <span className="mono text-xs uppercase tracking-widest">Awaiting Next Period Inputs</span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* === SCREEN 3: CONSEQUENCE === */}
        {screen === 3 && (
          <motion.div 
            key="screen3"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-5xl space-y-12 py-12"
          >
            <div className="text-center space-y-4">
              <h1 className="text-5xl md:text-7xl uppercase tracking-tighter">What You Built</h1>
              <p className="text-xl md:text-2xl font-serif italic text-gold">
                {simState.gini < 0.44 ? "A managed transition. Unequal, but not catastrophic." :
                 simState.gini < 0.54 ? "A bifurcated economy. The divide is structural now." :
                 "A two-tier labor market. Capital won."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Labor Share Chart */}
              <div className="card space-y-6">
                <h3 className="text-sm mono uppercase tracking-widest text-text-secondary border-b border-border pb-2">Labor Share of Output</h3>
                <div className="h-64 relative">
                  <CanvasChart 
                    data={simState.history.laborShare} 
                    color={simState.laborShare < 42 ? 'var(--color-red-accent)' : 'var(--color-gold)'}
                    baseline={58}
                    floor={42}
                  />
                </div>
                <p className="text-xs text-text-secondary mono leading-relaxed">
                  Historical baseline (1947): 58%. Your final state: {simState.laborShare.toFixed(1)}%. 
                  A falling labor share indicates that productivity gains are being captured by capital owners rather than workers.
                </p>
              </div>

              {/* Wage Divergence Chart */}
              <div className="card space-y-6">
                <h3 className="text-sm mono uppercase tracking-widest text-text-secondary border-b border-border pb-2">Wage Divergence by Sector</h3>
                <div className="h-64 relative">
                  <MultiLineChart 
                    data={simState.history.wages} 
                    sectors={SECTORS}
                  />
                </div>
                <p className="text-xs text-text-secondary mono leading-relaxed">
                  The visual "splitting" of these lines represents the structural decoupling of wages based on task profile. 
                  Routine cognitive roles collapsed while relational roles gained scarcity value.
                </p>
              </div>

              {/* Winners & Losers */}
              <div className="card md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="text-green-accent mono uppercase text-xs font-bold tracking-widest flex items-center gap-2">
                    <TrendingUp size={14} /> Sectors that Gained
                  </h3>
                  <div className="space-y-4">
                    {SECTORS.filter(s => simState.sectorStats[s.id].wageIndex > s.startingWage).map(s => (
                      <div key={s.id} className="border-l-2 border-green-accent pl-4">
                        <span className="font-bold text-sm">{s.name}</span>
                        <p className="text-[10px] text-text-secondary mt-1">
                          {s.taskProfile === 'Relational' ? "High relational content shielded workers from substitution, allowing them to capture AI productivity gains." :
                           s.taskProfile === 'Judgment' ? "Judgment-based tasks complemented AI, increasing the marginal value of human oversight." :
                           "Mixed task profile allowed for a partial transition without total displacement."}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-red-accent mono uppercase text-xs font-bold tracking-widest flex items-center gap-2">
                    <TrendingDown size={14} /> Sectors that Lost
                  </h3>
                  <div className="space-y-4">
                    {SECTORS.filter(s => simState.sectorStats[s.id].wageIndex <= s.startingWage).map(s => (
                      <div key={s.id} className="border-l-2 border-red-accent pl-4">
                        <span className="font-bold text-sm">{s.name}</span>
                        <p className="text-[10px] text-text-secondary mt-1">
                          {s.taskProfile === 'Routine Cognitive' ? "High routine cognitive content made these roles easily substitutable by AI capital." :
                           "High automation deployment outpaced the creation of new complementary tasks."}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* The Number That Looked Fine */}
              <div className="card md:col-span-2 bg-surface-raised text-center py-12 space-y-6">
                <div className="space-y-2">
                  <span className="text-xs mono uppercase text-text-secondary tracking-widest">The Number That Looked Fine</span>
                  <div className="text-7xl font-mono font-bold text-gold">{simState.capitalEfficiency.toFixed(0)}</div>
                </div>
                <div className="max-w-2xl mx-auto space-y-4">
                  <p className="text-lg font-serif italic text-text-primary">
                    "This number rose every single year. It measures how efficiently capital is being deployed — not how workers are faring."
                  </p>
                  <p className="text-sm text-text-secondary mono">
                    GDP can grow while labor share collapses. That tension is not a bug in the model. It is a feature of the current economy.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-center pt-8">
              <button 
                onClick={() => setScreen(4)}
                className="btn-primary flex items-center gap-3"
              >
                Understand Why <ArrowRight size={18} />
              </button>
            </div>
          </motion.div>
        )}

        {/* === SCREEN 4: EXPLAINER === */}
        {screen === 4 && (
          <motion.div 
            key="screen4"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-3xl py-20 space-y-16"
          >
            <header className="space-y-4 border-b border-border pb-12">
              <h1 className="text-5xl md:text-6xl leading-tight">Why AI Doesn't Affect Everyone the Same Way</h1>
              <p className="text-xl md:text-2xl text-gold italic font-serif">
                The answer isn't about skill. It's about the economic character of what you do.
              </p>
            </header>

            <article className="space-y-12 text-lg leading-relaxed text-text-primary/90">
              <p>
                Every major economic disruption follows the same pattern: a technology makes something abundant that was once scarce. In the first industrial revolution, it was physical force. In the second, it was distance (via the steam engine and telegraph). In the third, it was calculation. The Fourth Wave is AI, and the thing becoming abundant is cognitive labor—specifically, the kind that processes information according to predictable rules.
              </p>

              <p>
                Economists distinguish between two effects: <strong>substitution</strong> and <strong>complementation</strong>. AI substitutes for routine cognitive tasks—reviewing contracts, processing insurance claims, sorting logistics, or answering standardized queries—because these tasks can be decomposed into patterns a model can learn. Conversely, AI complements judgment-based and relational tasks—diagnosing complex medical cases, teaching a struggling student, or negotiating trust—because these tasks require context, accountability, and human presence that cannot be productized.
              </p>

              <p>
                In the simulation you just ran, the sectors that lost employment and wages were high on routine cognitive content. The sectors that held or gained were high on relational or judgment content. As a player, you likely accelerated this by deploying capital fastest where efficiency gains were most legible—which is exactly what market incentives do. We automate the easy things first, even if those "easy" things were once the foundation of the middle class.
              </p>

              <p>
                The widening inequality (the Gini coefficient) in this model doesn't happen because some people are lazy or unskilled. It happens because the market rewards capital deployment, and the workers who thrive are those whose tasks were already hard to automate. Workers in substitutable roles lose bargaining power; workers in complementary roles gain it. The result is a structural wage divergence driven by task composition, not individual merit.
              </p>

              <div className="bg-surface-raised p-8 border-l-4 border-gold space-y-4 italic text-text-secondary">
                <p>
                  The data supports this transition. The labor share of U.S. GDP fell from ~65% in 1947 to approximately 56–58% by the early 2020s. Wage growth for college-educated workers in routine cognitive roles has flattened since 2010 despite rising productivity. Meanwhile, employment in "non-routine interpersonal" occupations grew faster than any other category between 2010–2022. These are not predictions; they are already in the data.
                </p>
              </div>

              <p>
                The credential you hold matters less than the task you perform. The question worth asking—about your own work, your industry, your career—is not "Am I smart enough?" but "Is what I do the kind of thing a system can learn to do better than me?" That question has a real answer. And it is worth knowing it.
              </p>
            </article>

            <footer className="pt-12 border-t border-border space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <span className="text-[10px] mono text-gold uppercase tracking-widest">Source 01</span>
                  <p className="text-[11px] text-text-secondary leading-tight">MIT Work of the Future, The Work of the Future: Building Better Jobs in an Age of Intelligent Machines, 2023</p>
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] mono text-gold uppercase tracking-widest">Source 02</span>
                  <p className="text-[11px] text-text-secondary leading-tight">Acemoglu, D. & Restrepo, P., Tasks, Automation, and the Rise in U.S. Wage Inequality, Econometrica, 2022</p>
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] mono text-gold uppercase tracking-widest">Source 03</span>
                  <p className="text-[11px] text-text-secondary leading-tight">Bureau of Labor Statistics, Productivity and Costs, U.S. Department of Labor, 2024</p>
                </div>
              </div>

              <div className="flex justify-center pt-12">
                <button 
                  onClick={resetSim}
                  className="btn-primary"
                >
                  Run the Simulation Again
                </button>
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// === CHART COMPONENTS ===

const CanvasChart = ({ data, color, baseline, floor }: { data: number[], color: string, baseline: number, floor: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    const min = 30;
    const max = 65;
    const range = max - min;

    const getY = (val: number) => padding + chartHeight - ((val - min) / range) * chartHeight;
    const getX = (i: number) => padding + (i / (data.length - 1)) * chartWidth;

    // Draw Grid
    ctx.strokeStyle = '#252530';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    
    // Baseline
    const baselineY = getY(baseline);
    ctx.beginPath();
    ctx.moveTo(padding, baselineY);
    ctx.lineTo(padding + chartWidth, baselineY);
    ctx.stroke();
    ctx.fillStyle = '#6b6b7a';
    ctx.font = '10px IBM Plex Mono';
    ctx.fillText(`Year 0 (${baseline}%)`, padding + chartWidth + 5, baselineY + 3);

    // Floor
    const floorY = getY(floor);
    ctx.beginPath();
    ctx.moveTo(padding, floorY);
    ctx.lineTo(padding + chartWidth, floorY);
    ctx.stroke();
    ctx.fillText(`Hist. Floor (${floor}%)`, padding + chartWidth + 5, floorY + 3);

    // Draw Line
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    
    data.forEach((val, i) => {
      const x = getX(i);
      const y = getY(val);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw Points
    ctx.fillStyle = color;
    data.forEach((val, i) => {
      ctx.beginPath();
      ctx.arc(getX(i), getY(val), 4, 0, Math.PI * 2);
      ctx.fill();
    });

  }, [data, color, baseline, floor]);

  return <canvas ref={canvasRef} className="w-full h-full" />;
};

const MultiLineChart = ({ data, sectors }: { data: Record<string, number[]>, sectors: Sector[] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    const allValues = Object.values(data).flat();
    const min = Math.min(...allValues) * 0.9;
    const max = Math.max(...allValues) * 1.1;
    const range = max - min;

    const getY = (val: number) => padding + chartHeight - ((val - min) / range) * chartHeight;
    const getX = (i: number) => padding + (i / 10) * chartWidth;

    sectors.forEach(s => {
      const sectorData = data[s.id];
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      
      sectorData.forEach((val, i) => {
        const x = getX(i);
        const y = getY(val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Label end
      const lastVal = sectorData[sectorData.length - 1];
      ctx.fillStyle = s.color;
      ctx.font = '9px IBM Plex Mono';
      ctx.fillText(s.name.split(' ')[0], getX(sectorData.length - 1) + 5, getY(lastVal));
    });

  }, [data, sectors]);

  return <canvas ref={canvasRef} className="w-full h-full" />;
};
