import React, { useEffect, useState } from 'react';
import {
  Barrio,
  BottomTabId,
  CabinetArea,
  Claim,
  GameState,
  HeatmapLayerId,
  Secretary,
  WorkOrder,
} from './types/game';
import {
  closeMonth,
  createNewGame,
  delegateClaim,
  inaugurateProvinceRequest,
  inaugurateWork,
  launchInspection,
  launchPublicWork,
  resolveClaimOption,
  sendProvinceRequest,
  snoozeClaim,
  startReelectionMandate,
  submitOrdinance,
} from './engine/simulation';
import { AD_CAMPAIGNS } from './data/catalogs';
import { deleteSave, fetchOfficialUsdRate, loadAllSaves, migrateGameState, saveGame } from './engine/storage';
import { playSound, setMuted as setAudioMuted } from './engine/audio';
import { clamp, formatMoney, MONTH_NAMES } from './engine/format';
import { PUBLIC_WORKS } from './data/catalogs';
import { MAP_LANDMARKS } from './data/generalPico';

import { IsometricMap } from './components/IsometricMap';
import { SetupWizard } from './components/SetupWizard';
import { TopHud } from './components/TopHud';
import { FloatingWidgets } from './components/FloatingWidgets';
import { BottomTabs } from './components/BottomTabs';
import { ClaimCardModal } from './components/ClaimCardModal';
import { ClaimsPanel } from './components/ClaimsPanel';
import { ActionsPanel } from './components/ActionsPanel';
import { WorksPanel } from './components/WorksPanel';
import { RoscaPanel } from './components/RoscaPanel';
import { CabinetPanel } from './components/CabinetPanel';
import { BudgetPanel } from './components/BudgetPanel';
import {
  AchievementsModal,
  AdvisorModal,
  BarrioTourModal,
  EnvironmentModal,
  GoalsAndRulesModal,
  MenuModal,
  ModalShell,
  ThreatModal,
} from './components/OverlaysAndModals';
import { MonthSummaryModal } from './components/MonthSummaryModal';
import { RadioInterviewModal } from './components/RadioInterviewModal';
import { ElectionModal, GameOverModal } from './components/ElectionAndGameOver';
import { TutorialOverlay } from './components/TutorialOverlay';

type OverlayType =
  | null
  | 'menu'
  | 'barrio'
  | 'goals'
  | 'advisor'
  | 'achievements'
  | 'environment'
  | 'threat'
  | 'close_confirm';

export default function App() {
  const [saves, setSaves] = useState<GameState[]>(() => loadAllSaves());
  const [game, setGame] = useState<GameState | null>(null);
  const [usdRate, setUsdRate] = useState<number>(1200);
  const [muted, setMuted] = useState(false);

  const [activeTab, setActiveTab] = useState<BottomTabId | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapLayerId>('none');
  const [focusTarget, setFocusTarget] = useState<{ x: number; y: number; zoom?: number; ts: number } | null>(null);
  const [activeClaim, setActiveClaim] = useState<Claim | null>(null);
  const [selectedWork, setSelectedWork] = useState<WorkOrder | null>(null);
  const [overlay, setOverlay] = useState<OverlayType>(null);
  const [showNewspaper, setShowNewspaper] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [decreeBanner, setDecreeBanner] = useState<{ title: string; text: string; ribbon?: boolean } | null>(null);
  const [kpiDeltas, setKpiDeltas] = useState<{ approval?: string; cash?: string; control?: string; id: number } | null>(null);
  const [placingWork, setPlacingWork] = useState<{ defId: string; name: string; barrioId: string; schoolName?: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetchOfficialUsdRate().then(setUsdRate);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  };

  const commitGame = (next: GameState) => {
    if (game) {
      const dAp = Math.round((next.approval - game.approval) * 10) / 10;
      const dCa = Math.round(next.cash - game.cash);
      const dCo = Math.round((next.control - game.control) * 10) / 10;
      if (dAp !== 0 || dCa !== 0 || dCo !== 0) {
        const id = Date.now();
        setKpiDeltas({
          id,
          approval: dAp !== 0 ? `${dAp > 0 ? '+' : ''}${dAp.toFixed(1).replace('.', ',')}%` : undefined,
          cash: dCa !== 0 ? formatMoney(dCa, next.currency, usdRate, true) : undefined,
          control: dCo !== 0 ? `${dCo > 0 ? '+' : ''}${dCo.toFixed(0)}%` : undefined,
        });
        window.setTimeout(() => setKpiDeltas((prev) => (prev?.id === id ? null : prev)), 1600);
      }
      // Avisos dinámicos de barrios ganados/perdidos (>60%)
      for (const nb of next.barrios) {
        const ob = game.barrios.find((x) => x.id === nb.id);
        if (!ob) continue;
        if (ob.approval < 60 && nb.approval >= 60) {
          showToast(`💚 Ganaste ${nb.name} (${Math.round(nb.approval)}%)`);
        } else if (ob.approval >= 60 && nb.approval < 60) {
          showToast(`💔 Se te fue ${nb.name} (${Math.round(nb.approval)}%)`);
        }
      }
    }
    setGame(next);
    saveGame(next);
    setSaves(loadAllSaves());
  };

  const triggerDecree = (title: string, text: string, ribbon = false) => {
    setDecreeBanner({ title, text, ribbon });
    playSound(ribbon ? 'aplausos' : 'decreto');
    window.setTimeout(() => setDecreeBanner(null), 1700);
  };

  const handleToggleMute = () => {
    const m = !muted;
    setMuted(m);
    setAudioMuted(m);
  };

  const handleStartNewGame: React.ComponentProps<typeof SetupWizard>['onStartGame'] = (params) => {
    const next = createNewGame(params);
    commitGame(next);
    setActiveTab(null);
    setShowTutorial(true);
    setFocusTarget({ x: 0, y: 10, zoom: window.innerWidth < 640 ? 0.74 : 0.86, ts: Date.now() });
    playSound('aplausos');
  };

  const handleLoadSave = (s: GameState) => {
    const migrated = migrateGameState(s);
    setGame(migrated);
    saveGame(migrated);
    setSaves(loadAllSaves());
    setActiveTab(null);
    setShowTutorial(!migrated.tutorialCompleted);
    setFocusTarget({ x: 0, y: 10, zoom: window.innerWidth < 640 ? 0.74 : 0.86, ts: Date.now() });
    playSound('click');
  };

  const handleDeleteSave = (id: string) => {
    setSaves(deleteSave(id));
  };

  if (!game) {
    return (
      <SetupWizard
        saves={saves}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
        onStartGame={handleStartNewGame}
      />
    );
  }

  const readyWorksCount =
    game.works.filter((w) => w.status === 'lista_inaugurar').length +
    game.provinceRequests.filter((r) => r.status === 'aprobado_inaugurar').length;

  const activeBarrio: Barrio =
    game.barrios.find((b) => b.id === game.activeBarrioFocusId) || game.barrios[0];

  const handleSelectClaim = (c: Claim) => {
    setActiveClaim(c);
    setActiveTab(null);
    setFocusTarget({ x: c.x, y: c.y, zoom: 0.85, ts: Date.now() });
    playSound('click');
  };

  const handleSelectBarrio = (b: Barrio) => {
    commitGame({ ...game, activeBarrioFocusId: b.id });
    setFocusTarget({ x: b.x, y: b.y, zoom: 0.72, ts: Date.now() });
    setOverlay('barrio');
    playSound('click');
  };

  const handleCloseMonth = () => {
    setOverlay(null);
    setActiveTab(null);
    setActiveClaim(null);
    const next = closeMonth(game);
    commitGame(next);
    setShowNewspaper(true);
    playSound(next.hadEmergencyThisMonth ? 'sirena' : 'newspaper');
  };

  const handleLaunchWork = (
    defId: string,
    barrioId: string,
    schoolName?: string,
    customCoords?: { x: number; y: number }
  ) => {
    const res = launchPublicWork(game, defId, barrioId, schoolName, customCoords);
    if (res.error) {
      showToast(`⚠️ ${res.error}`);
      if (res.blockedByCouncil) setActiveTab('rosca');
      playSound('alert');
      return;
    }
    commitGame(res.next);
    if (defId === 'led' || defId === 'postes_luz') {
      setHeatmap('alumbrado');
      showToast('💡 ¡Modo nocturno activado! Luminarias instaladas en el acto.');
    } else {
      showToast('🚧 Obra iniciada correctamente.');
    }
    if (customCoords) {
      setFocusTarget({ x: customCoords.x, y: customCoords.y, zoom: 0.9, ts: Date.now() });
    } else {
      const b = game.barrios.find((x) => x.id === barrioId);
      if (b) setFocusTarget({ x: b.x, y: b.y, zoom: 0.8, ts: Date.now() });
    }
    playSound('obra');
  };

  const handleDealCouncil = (id: string, kind: 'obra' | 'cargo' | 'favor') => {
    const member = game.council.find((c) => c.id === id);
    if (!member) return;
    const cost = kind === 'obra' ? 65 : kind === 'cargo' ? 12 : 0;
    const loyaltyGain = kind === 'obra' ? 22 : kind === 'cargo' ? 26 : 16;
    const favors =
      kind === 'obra'
        ? game.favors
        : [
            {
              id: `fav_${Date.now()}`,
              to: member.name,
              description: kind === 'cargo' ? 'Cargo prometido para un familiar' : '"Te debo una" en el Concejo',
              monthCreated: game.totalMonthsElapsed,
              paid: false,
            },
            ...game.favors,
          ];
    commitGame({
      ...game,
      cash: game.cash - cost,
      approval: kind === 'cargo' ? clamp(game.approval - 0.5, 5, 98) : game.approval,
      council: game.council.map((c) =>
        c.id === id ? { ...c, loyalty: clamp(c.loyalty + loyaltyGain, 5, 100) } : c
      ),
      favors,
    });
    showToast(`🤝 Acuerdo cerrado con ${member.name} (+${loyaltyGain} lealtad).`);
    playSound('aplausos');
  };

  const handleDealReferente = (id: string, kind: 'mate' | 'comedor' | 'puestos') => {
    const ref = game.referentes.find((r) => r.id === id);
    if (!ref) return;
    const cost = kind === 'mate' ? 0 : kind === 'comedor' ? 22 : 16;
    const gain = kind === 'mate' ? 6 : kind === 'comedor' ? 14 : 22;
    const nextRef = game.referentes.map((r) => {
      if (r.id !== id) return r;
      const loy = clamp(r.loyalty + gain, 5, 100);
      return { ...r, loyalty: loy, mobilizes: loy >= 70 };
    });
    commitGame({
      ...game,
      cash: game.cash - cost,
      control: kind === 'puestos' ? clamp(game.control + 1.5, 5, 98) : game.control,
      referentes: nextRef,
      barrios:
        kind === 'comedor'
          ? game.barrios.map((b) =>
              b.id === ref.barrioId ? { ...b, approval: clamp(b.approval + 1.5, 5, 98) } : b
            )
          : game.barrios,
      favors:
        kind === 'puestos'
          ? [
              {
                id: `fav_${Date.now()}`,
                to: ref.name,
                description: `Puestos municipales en ${ref.barrioName}`,
                monthCreated: game.totalMonthsElapsed,
                paid: false,
              },
              ...game.favors,
            ]
          : game.favors,
    });
    showToast(`🧉 ${ref.name} sumó +${gain} de lealtad.`);
    playSound('click');
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#94d577]">
      {/* Mapa isométrico 2.5D real de General Pico (Overture Maps + OSM) */}
      <IsometricMap
        barrios={game.barrios}
        claims={game.claims}
        works={game.works}
        pavedBarrioIds={game.pavedBarrioIds || []}
        heatmap={heatmap}
        focusTarget={focusTarget}
        placingWorkLabel={placingWork?.name || null}
        onSelectClaim={handleSelectClaim}
        onSelectBarrio={handleSelectBarrio}
        onSelectWork={(wrk) => {
          setSelectedWork(wrk);
          setActiveTab(null);
          setFocusTarget({ x: wrk.x, y: wrk.y, zoom: 0.9, ts: Date.now() });
          playSound('click');
        }}
        onPlaceWorkAt={(wx, wy) => {
          if (!placingWork) return;
          // Proteger edificios públicos emblemáticos
          const protectedHit = MAP_LANDMARKS.find(
            (lm) =>
              (lm.kind === 'muni' || lm.kind === 'concejo' || lm.kind === 'hospital' || lm.kind === 'plaza') &&
              Math.hypot(wx - lm.x, wy - lm.y) < 68
          );
          if (protectedHit) {
            showToast(`🚫 Ahí está ${protectedHit.name}: no se puede demoler. Elegí otro lugar.`);
            playSound('alert');
            return;
          }
          const { defId, barrioId, schoolName } = placingWork;
          setPlacingWork(null);
          handleLaunchWork(defId, barrioId, schoolName, { x: wx, y: wy });
        }}
      />

      {/* HUD superior */}
      <TopHud
        state={game}
        usdRate={usdRate}
        muted={muted}
        kpiDeltas={kpiDeltas}
        onToggleMute={handleToggleMute}
        onOpenMenu={() => setOverlay('menu')}
        onOpenBarrioTour={() => setOverlay('barrio')}
        onOpenGoals={() => setOverlay('goals')}
        onOpenBudget={() => setActiveTab((t) => (t === 'caja' ? null : 'caja'))}
        onOpenCabinet={() => setActiveTab((t) => (t === 'gabinete' ? null : 'gabinete'))}
        onOpenApprovalHeatmap={() => setHeatmap('aprobacion')}
        onCloseMonthPrompt={() => setOverlay('close_confirm')}
      />

      {/* Widgets flotantes sobre el mapa */}
      <FloatingWidgets
        state={game}
        heatmap={heatmap}
        onChangeHeatmap={setHeatmap}
        onFlyTo={(x, y, z) => setFocusTarget({ x, y, zoom: z, ts: Date.now() })}
        onOpenAdvisor={() => setOverlay('advisor')}
        onOpenAchievements={() => setOverlay('achievements')}
        onOpenEnvironment={() => setOverlay('environment')}
        onOpenThreat={() => setOverlay('threat')}
      />

      {/* Toast feedback */}
      {toast && (
        <div className="fixed top-[170px] left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1b2433]/95 border border-[#4fb3ff]/60 text-white text-xs font-bold shadow-2xl animate-sheet">
          {toast}
        </div>
      )}

      {/* Animación de sello de Decreto Firmado / Corte de Cinta */}
      {decreeBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div className={`animate-stamp border-4 ${decreeBanner.ribbon ? 'border-amber-400' : 'border-emerald-400'} bg-[#1b2433]/94 rounded-2xl px-7 py-4 text-center shadow-2xl`}>
            <div className={`text-[11px] font-black tracking-[0.25em] uppercase ${decreeBanner.ribbon ? 'text-amber-300' : 'text-emerald-300'}`}>
              {decreeBanner.ribbon ? '✂️ ¡Obra Inaugurada!' : 'Decreto Municipal · Firmado'}
            </div>
            <div className="text-xl font-black text-white mt-0.5">{decreeBanner.title}</div>
            <div className="text-xs text-slate-300 mt-1 max-w-xs">{decreeBanner.text}</div>
          </div>
        </div>
      )}

      {/* Paneles de las 6 pestañas inferiores */}
      {activeTab === 'reclamos' && (
        <ClaimsPanel
          claims={game.claims}
          onClose={() => setActiveTab(null)}
          onOpenClaim={handleSelectClaim}
        />
      )}

      {activeTab === 'acciones' && (
        <ActionsPanel
          state={game}
          usdRate={usdRate}
          onClose={() => setActiveTab(null)}
          onLaunchWork={handleLaunchWork}
          onStartPlaceWork={(defId, barrioId, schoolName) => {
            const def = PUBLIC_WORKS.find((w) => w.id === defId);
            if (!def) return;
            setActiveTab(null);
            setPlacingWork({ defId, name: def.name, barrioId, schoolName });
          }}
          onSendProvinceRequest={(defId, barrioId) => {
            const res = sendProvinceRequest(game, defId, barrioId);
            if (res.error) return showToast(`⚠️ ${res.error}`);
            commitGame(res.next);
            showToast('📨 Pedido enviado a Provincia / Nación.');
            playSound('click');
          }}
          onLaunchInspection={(defId, barrioId) => {
            const res = launchInspection(game, defId, barrioId);
            if (res.error) return showToast(`⚠️ ${res.error}`);
            commitGame(res.next);
            showToast('🚨 Operativo de control desplegado.');
            playSound('sirena');
          }}
          onHoldRally={(barrioId) => {
            const b = game.barrios.find((x) => x.id === barrioId);
            if (!b) return;
            commitGame({
              ...game,
              cash: game.cash - 48,
              approval: clamp(game.approval + 1.2, 5, 98),
              barrios: game.barrios.map((x) =>
                x.id === barrioId ? { ...x, approval: clamp(x.approval + 4.5, 5, 98) } : x
              ),
            });
            showToast(`📣 Acto político realizado en ${b.name}.`);
            playSound('aplausos');
          }}
          onRunAdCampaign={(campaignId) => {
            const c = AD_CAMPAIGNS.find((x) => x.id === campaignId);
            if (!c) return;
            commitGame({
              ...game,
              cash: game.cash - c.cost,
              approval: clamp(game.approval + c.approvalGain, 5, 98),
            });
            showToast(`📺 ${c.name} lanzada (+${c.approvalGain}% aprob.).`);
            playSound('aplausos');
          }}
          onSubmitOrdinance={(defId) => {
            const res = submitOrdinance(game, defId);
            if (res.error) return showToast(`⚠️ ${res.error}`);
            commitGame(res.next);
            showToast('🏛️ Proyecto girado al Concejo Deliberante.');
            playSound('click');
          }}
        />
      )}

      {activeTab === 'obras' && (
        <WorksPanel
          state={game}
          usdRate={usdRate}
          onClose={() => setActiveTab(null)}
          onInaugurateWork={(id) => {
            const w = game.works.find((x) => x.id === id);
            commitGame(inaugurateWork(game, id));
            if (w) {
              setFocusTarget({ x: w.x, y: w.y, zoom: 0.95, ts: Date.now() });
              triggerDecree(w.name, `Corte de cinta en ${w.barrioName}. ¡Aprobación y control en alza!`, true);
            } else {
              showToast('🎉 ¡Obra inaugurada!');
            }
          }}
          onInaugurateRequest={(id) => {
            commitGame(inaugurateProvinceRequest(game, id));
            showToast('🎉 ¡Obra provincial inaugurada!');
            playSound('aplausos');
          }}
          onFlyToWork={(x, y) => {
            setFocusTarget({ x, y, zoom: 0.9, ts: Date.now() });
            setActiveTab(null);
          }}
        />
      )}

      {activeTab === 'rosca' && (
        <RoscaPanel
          state={game}
          usdRate={usdRate}
          onClose={() => setActiveTab(null)}
          onDealCouncil={handleDealCouncil}
          onDealReferente={handleDealReferente}
          onOppositionAction={(kind) => {
            if (kind === 'negociar') {
              commitGame({
                ...game,
                oppositionStrength: clamp(game.oppositionStrength - 10, 5, 100),
                control: clamp(game.control - 3, 5, 98),
              });
              showToast('☕ Bajaste la tensión con Rubén Silva.');
            } else {
              const win = Math.random() < game.approval / 100;
              commitGame({
                ...game,
                oppositionStrength: clamp(game.oppositionStrength + (win ? -14 : 6), 5, 100),
                approval: clamp(game.approval + (win ? 2.2 : -1.8), 5, 98),
              });
              showToast(win ? '🥊 Ganaste el cruce mediático.' : '⚠️ El cruce salió mal y te costó imagen.');
            }
            playSound('click');
          }}
          onBuyMediaAd={() => {
            commitGame({
              ...game,
              cash: game.cash - 52,
              approval: clamp(game.approval + 2, 5, 98),
              oppositionStrength: clamp(game.oppositionStrength - 5, 5, 100),
            });
            showToast('📣 Pauta activa en medios piquenses (+2% aprob.).');
            playSound('cash');
          }}
        />
      )}

      {activeTab === 'gabinete' && (
        <CabinetPanel
          state={game}
          usdRate={usdRate}
          onClose={() => setActiveTab(null)}
          onCabinetMeeting={() => {
            commitGame({
              ...game,
              cabinetMeetingCooldown: 20,
              cabinet: game.cabinet.map((s) => ({
                ...s,
                traits: { ...s.traits, lealtad: clamp(s.traits.lealtad + 8, 10, 99) },
                perceivedTraits: { ...s.perceivedTraits, lealtad: clamp(s.perceivedTraits.lealtad + 8, 10, 99) },
              })),
            });
            showToast('🗣️ Reunión de gabinete: +8 lealtad a todo el equipo.');
            playSound('aplausos');
          }}
          onAuditSecretary={(secId) => {
            commitGame({
              ...game,
              cash: game.cash - 32,
              cabinet: game.cabinet.map((s) => (s.id === secId ? { ...s, audited: true } : s)),
            });
            showToast('🔍 Auditoría lista: ahora ves los valores reales.');
            playSound('click');
          }}
          onRotateSecretary={(secId) => {
            const areas: CabinetArea[] = ['obras', 'hacienda', 'seguridad', 'social', 'salud'];
            const idx = game.cabinet.findIndex((s) => s.id === secId);
            if (idx < 0) return;
            const nextIdx = (idx + 1) % game.cabinet.length;
            const copy = [...game.cabinet];
            const areaA = copy[idx].area;
            const areaB = copy[nextIdx].area;
            copy[idx] = { ...copy[idx], area: areaB };
            copy[nextIdx] = { ...copy[nextIdx], area: areaA };
            commitGame({ ...game, cabinet: copy });
            showToast(`🔄 Rotación entre ${areas.includes(areaA) ? areaA : ''} y ${areaB}.`);
            playSound('click');
          }}
          onReplaceSecretary={(oldId: string, candidate: Secretary) => {
            commitGame({
              ...game,
              approval: clamp(game.approval - 1.5, 5, 98),
              control: clamp(game.control - 4, 5, 98),
              cabinet: game.cabinet.map((s) => (s.id === oldId ? candidate : s)),
            });
            showToast(`👔 Nuevo secretario: ${candidate.name}.`);
            playSound('click');
          }}
        />
      )}

      {activeTab === 'caja' && (
        <BudgetPanel
          state={game}
          usdRate={usdRate}
          onClose={() => setActiveTab(null)}
          onAdjustTsg={(deltaPct) => {
            const newRate = clamp(game.tsgRatePct + deltaPct, 60, 180);
            commitGame({
              ...game,
              tsgRatePct: newRate,
              approval: clamp(game.approval + (deltaPct > 0 ? -0.9 : 0.7), 5, 98),
            });
          }}
          onRecoverInflationDelay={() => {
            commitGame({
              ...game,
              tsgDelayPct: 0,
              approval: clamp(game.approval - 1.2, 5, 98),
            });
            showToast('💰 Se recuperó el atraso inflacionario de la tasa.');
            playSound('cash');
          }}
          onAdjustAreaBudget={(area, delta) => {
            const newBudget = Math.max(250, game.secretariatBudgets[area] + delta);
            const pctDelta = delta > 0 ? 5 : -5;
            commitGame({
              ...game,
              secretariatBudgets: { ...game.secretariatBudgets, [area]: newBudget },
              cabinet: game.cabinet.map((s) =>
                s.area === area
                  ? { ...s, realBudgetPct: clamp(s.realBudgetPct + pctDelta, 50, 130) }
                  : s
              ),
              unionMood: clamp(game.unionMood + (delta < 0 ? -3 : 2), 0, 100),
            });
          }}
          onSubmitRevenueOrdinance={(defId) => {
            const res = submitOrdinance(game, defId);
            if (res.error) return showToast(`⚠️ ${res.error}`);
            commitGame(res.next);
            showToast('🏛️ Ordenanza recaudatoria enviada al Concejo.');
            playSound('click');
          }}
        />
      )}

      {/* Barra inferior de 6 pestañas */}
      <BottomTabs
        activeTab={activeTab}
        claimsCount={game.claims.length}
        readyWorksCount={readyWorksCount}
        onSelectTab={(t) => {
          setActiveTab((prev) => (prev === t ? null : t));
          playSound('click');
        }}
      />

      {/* Tarjeta de reclamo activo */}
      {activeClaim && (
        <ClaimCardModal
          claim={activeClaim}
          secretary={game.cabinet.find((s) => s.area === activeClaim.area) || game.cabinet[0]}
          environment={game.environment}
          currency={game.currency}
          usdRate={usdRate}
          onClose={() => setActiveClaim(null)}
          onChooseOption={(optId) => {
            const res = resolveClaimOption(game, activeClaim.id, optId);
            commitGame(res.next);
            setActiveClaim(null);
            triggerDecree(activeClaim.title, res.outcome);
          }}
          onDelegate={() => {
            const res = delegateClaim(game, activeClaim.id);
            commitGame(res.next);
            setActiveClaim(null);
            showToast(`👔 ${res.outcome}`);
            playSound('click');
          }}
          onSnooze={() => {
            commitGame(snoozeClaim(game, activeClaim.id));
            setActiveClaim(null);
            showToast('🗄️ Cajoneado: pasa a Urgente (+3d) y sigue escalando.');
            playSound('click');
          }}
        />
      )}

      {/* Detalle de obra en curso o lista para inaugurar */}
      {selectedWork && (() => {
        const currentWork = game.works.find((w) => w.id === selectedWork.id) || selectedWork;
        const pct = currentWork.status === 'lista_inaugurar'
          ? 100
          : Math.round(
              Math.max(0, Math.min(100, ((currentWork.daysTotal - currentWork.daysLeft) / Math.max(1, currentWork.daysTotal)) * 100))
            );
        return (
          <ModalShell
            title={`${currentWork.emoji || '🚧'} ${currentWork.name}`}
            onClose={() => setSelectedWork(null)}
          >
            <div className="space-y-3 text-xs text-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">{currentWork.barrioName}</div>
                  {currentWork.schoolName && (
                    <div className="text-[11px] text-slate-400">{currentWork.schoolName}</div>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                    currentWork.status === 'lista_inaugurar'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                  }`}
                >
                  {currentWork.status === 'lista_inaugurar' ? '✂️ Lista para inaugurar' : '🚧 En construcción'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#0f172a]/70 border border-slate-600/40 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-semibold">
                    {currentWork.status === 'lista_inaugurar'
                      ? '¡Obra terminada!'
                      : `Faltan ${currentWork.daysLeft} día${currentWork.daysLeft === 1 ? '' : 's'} de ${currentWork.daysTotal}`}
                  </span>
                  <span className="font-black text-sky-300">{pct}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      currentWork.status === 'lista_inaugurar' ? 'bg-emerald-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#0f172a]/60 border border-slate-600/30">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Inversión</div>
                  <div className="text-sm font-black text-white mt-0.5">
                    {formatMoney(currentWork.cost, game.currency, usdRate)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0f172a]/60 border border-slate-600/30">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Mant. mensual</div>
                  <div className="text-sm font-black text-amber-300 mt-0.5">
                    {formatMoney(currentWork.maintenanceMonthly, game.currency, usdRate)}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setSelectedWork(null)}
                  className="flex-1 py-2.5 rounded-xl bg-[#26324a] text-slate-200 font-bold text-xs"
                >
                  Cerrar
                </button>
                {currentWork.status === 'lista_inaugurar' ? (
                  <button
                    onClick={() => {
                      const w = game.works.find((x) => x.id === currentWork.id);
                      commitGame(inaugurateWork(game, currentWork.id));
                      setSelectedWork(null);
                      if (w) {
                        setFocusTarget({ x: w.x, y: w.y, zoom: 0.95, ts: Date.now() });
                        triggerDecree(w.name, `Corte de cinta en ${w.barrioName}. ¡Aprobación y control en alza!`, true);
                      } else {
                        showToast('🎉 ¡Obra inaugurada!');
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                  >
                    ✂️ Inaugurar obra ahora
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSelectedWork(null);
                      setActiveTab('obras');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
                  >
                    Ver en pestaña Obras
                  </button>
                )}
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* Modales secundarios */}
      {overlay === 'barrio' && (
        <BarrioTourModal
          state={game}
          barrio={activeBarrio}
          onClose={() => setOverlay(null)}
          onSelectBarrioId={(id) => {
            const b = game.barrios.find((x) => x.id === id);
            commitGame({ ...game, activeBarrioFocusId: id });
            if (b) setFocusTarget({ x: b.x, y: b.y, zoom: 0.72, ts: Date.now() });
          }}
          onQuickWork={(defId, barrioId) => {
            setOverlay(null);
            handleLaunchWork(defId, barrioId);
          }}
        />
      )}

      {overlay === 'threat' && (
        <ThreatModal
          state={game}
          usdRate={usdRate}
          onClose={() => setOverlay(null)}
          onCampaign={() => {
            commitGame({
              ...game,
              cash: game.cash - 72,
              threat: { ...game.threat, level: Math.max(0, game.threat.level - 7) },
            });
            setOverlay(null);
            showToast('♻️ Campaña de separación lanzada (−7 Relleno).');
            playSound('aplausos');
          }}
          onGoToPlant={() => {
            setOverlay(null);
            setActiveTab('acciones');
          }}
        />
      )}

      {overlay === 'goals' && (
        <GoalsAndRulesModal state={game} usdRate={usdRate} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'advisor' && (
        <AdvisorModal state={game} usdRate={usdRate} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'achievements' && (
        <AchievementsModal state={game} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'environment' && (
        <EnvironmentModal state={game} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'menu' && (
        <MenuModal
          state={game}
          usdRate={usdRate}
          onClose={() => setOverlay(null)}
          onToggleCurrency={() =>
            commitGame({ ...game, currency: game.currency === 'ARS' ? 'USD' : 'ARS' })
          }
          onOpenTutorial={() => {
            setOverlay(null);
            setShowTutorial(true);
          }}
          onSaveNow={() => {
            saveGame(game);
            showToast('💾 Partida guardada en este navegador.');
          }}
          onExitToStart={() => {
            setOverlay(null);
            setGame(null);
            setSaves(loadAllSaves());
          }}
        />
      )}

      {overlay === 'close_confirm' && (
        <ModalShell
          title={`FIN DE TURNO: ¿Cerrar ${MONTH_NAMES[game.monthIndex]}?`}
          onClose={() => setOverlay(null)}
        >
          <div className="space-y-2 text-xs text-slate-200">
            <div>Sin atender: <strong className="text-amber-300">{game.claims.filter((c) => !c.snoozed).length}</strong></div>
            <div>Cajoneados: <strong className="text-rose-300">{game.claims.filter((c) => c.snoozed).length}</strong></div>
            <div>Días que pasan: <strong>{Math.max(1, 30 - game.day + 1)}</strong></div>
            <div>Obras en curso: <strong>{game.works.filter((w) => w.status === 'en_curso').length}</strong></div>
            <p className="text-slate-400">
              Siguen pendientes el mes que viene: en amarillo ya pueden escalar, y en rojo restan aprobación todos los días hasta vencer a los 60 días.
            </p>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              onClick={() => setOverlay(null)}
              className="flex-1 py-2.5 rounded-xl bg-[#26324a] text-slate-200 font-bold text-xs"
            >
              Seguir decidiendo
            </button>
            <button
              onClick={handleCloseMonth}
              className="flex-1 py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
            >
              Cerrar mes ▶
            </button>
          </div>
        </ModalShell>
      )}

      {/* Diario local de cierre de mes */}
      {showNewspaper && game.lastNewspaper && (
        <MonthSummaryModal
          edition={game.lastNewspaper}
          currency={game.currency}
          usdRate={usdRate}
          onContinue={() => setShowNewspaper(false)}
        />
      )}

      {/* Entrevista radial EN VIVO (aparece después del diario) */}
      {!showNewspaper && game.pendingRadio && !game.gameOver && (
        <RadioInterviewModal
          interview={game.pendingRadio}
          state={game}
          onFinish={(imageDelta, summary) => {
            const isDebate = game.pendingRadio?.id.startsWith('debate_') ?? false;
            const skipped = isDebate && summary.includes('No atendiste');
            commitGame({
              ...game,
              approval: clamp(game.approval + imageDelta, 5, 98),
              skippedDebate: skipped ? true : game.skippedDebate,
              pendingRadio: null,
            });
            showToast(`🎙️ ${summary}${skipped ? ' (−4 votos en la elección)' : ''}`);
          }}
        />
      )}

      {/* Elecciones */}
      {!showNewspaper && !game.pendingRadio && game.pendingElection && (
        <ElectionModal
          result={game.pendingElection}
          onContinue={() => commitGame({ ...game, pendingElection: null })}
          onReelect={(projects) => commitGame(startReelectionMandate(game, projects))}
        />
      )}

      {/* Game Over */}
      {!showNewspaper && !game.pendingElection && game.gameOver && (
        <GameOverModal
          gameOver={game.gameOver}
          currency={game.currency}
          usdRate={usdRate}
          onRestart={() => {
            setGame(null);
            setSaves(loadAllSaves());
          }}
        />
      )}

      {/* Tutorial guiado */}
      {showTutorial && !showNewspaper && !game.pendingRadio && (
        <TutorialOverlay
          onClose={() => {
            setShowTutorial(false);
            commitGame({ ...game, tutorialCompleted: true });
          }}
        />
      )}
    </div>
  );
}
