"use client";
import GameResultSummary from "./GameResultSummary";
import RivalScoreboard, { type RivalResult } from "./RivalScoreboard";
import { safeStorage } from "@/lib/safeStorage";
import { setPlayerAvatar } from "@/lib/playerLook";
import { loadGameAssets } from "@/lib/gameAssets";
import GameActionButton from "./GameActionButton";
import CatalogBrowser, { gameAccent } from "./CatalogBrowser";
import shellStyles from "./ProductShell.module.css";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePublicMatchAvailability, usePendingMatchResolution } from "@/lib/usePublicMatchState";
import OrbitalScene from "./OrbitalScene";
import AtomScene from "./AtomScene";
import UiIcon from "./UiIcon";
import ProviderLogo from "./ProviderLogo";
import { AUTH_PROVIDERS, visibleProviders, type AuthProviderId, type AuthProviderInfo } from "@/lib/authProviders";
import { assignTop, codePlatform, currentPlatform, platformLetter, type Platform } from "@/lib/platform";
import { PRODUCT_NAME } from "@/lib/productIdentity";
import GameLoader from "./GameLoader";
import RecentAttempts from "./RecentAttempts";
import GroupHub from "./GroupHub";
import { exchange } from "@/lib/wallet";
import WalletPanel from "./WalletPanel";
import { NoticeInboxView, NoticeToast, useNotices } from "./NoticeCenter";
import StudioWelcome from "./StudioWelcome";
import { GAMES, GAME_CREATOR_DEFAULT, getGameDefinition, modeForStake, prizeForStake, type GameMeta, type MatchMode, type Stake, scoreBeats, lowerScoreWins, isBetterScore, bestScoreKey, playableForMoney } from "@/lib/games";
import { DEMO_MEMBERS, createDemoClosedGroup, isSimulatedMemberId, joinDemoClosedGroup, withoutSimulatedMembers, type ClosedGroup } from "@/lib/groupPlay";
import { SAMPLE_GROUP_NAMES, SAMPLE_RANKING_NAMES } from "@/lib/demo/sampleNames";
import { RANDOM_GAME, assignRival, createGroupCompetition, isGroupCompetition, nextGroupMatch, recordGroupScore, relayTotals, roundAwaitingRival, type GroupCompetition, type GroupConfig } from "@/lib/groupCompetition";
import { inventRivalGroup, playSimulatedMembers, voteWithSimulatedMembers, type RivalSample } from "@/lib/demo/groupRivals";
import type { GameResult } from "@/lib/types";
import SoundMenu from "./SoundMenu";
import ServerGroups from "./ServerGroups";
import { setNextPairing } from "@/lib/verified/attemptTransport";
import { flushAnalytics, setAnalyticsEnabled, track } from "@/lib/analytics";
import { gameTone, haptic, setGameSoundEnabled, startGameMusic, stopGameMusic } from "@/lib/gameFeedback";
import { formatMoney, formatNumber, initLocale, setLocale, t, useI18n, LOCALE_STORAGE_KEY, type MessageKey, type Vars } from "@/lib/i18n";
import { matchLocale } from "@/lib/i18n/locales";
import { gameName } from "@/lib/i18n/games";
import type { DocId } from "@/lib/i18n/docs";
import { initSettings, resetSettings, updateSettings, useSettings, SETTINGS_STORAGE_KEY } from "@/lib/settings";
import DocSheet from "./DocSheet";
import SettingsScreen from "./SettingsScreen";
import ConfirmDialog from "./ConfirmDialog";
import LanguagePicker from "./LanguagePicker";
import LeagueResult from "./LeagueResult";
import RankingHub from "./GameRanking";
import { PORTRAIT_COUNT, portraitCrop, portraitSrc } from "@/lib/avatars";
import PlayerProgress from "./PlayerProgress";
import MyGroupTables, { type GroupTable } from "./MyGroupTables";
import { RIVALS, emptyLeague, isLeagueState, leagueRival, recordLeagueResult, LEAGUE_COLORS, type LeagueRecord, type LeagueRival, type LeagueState, type LeagueTier } from "@/lib/leagues";
import dynamic from "next/dynamic";
// v153: the studio proposal form loads only when the catalogue tab opens it.
const GameProposal = dynamic(() => import("./GameProposal"), { ssr: false });

type Screen = "welcome" | "welcome-back" | "avatar-setup" | "home" | "group" | "game" | "profile" | "legal" | "ranking" | "settings";
type Provider = AuthProviderId | null;
type Turn = "create" | "existing";
type MatchScope = "duel" | "group";

type EarningsPoint = { label: string; value: number };
/** `label` is the stored fallback; new entries also carry a message key so they follow the language. */
type Movement = { label: string; amount: number; key?: MessageKey; vars?: Vars; gameId?: string };

type PersistedState = {
  onboarded: boolean;
  provider: Provider;
  playerName: string;
  avatarId: number;
  avatarSrc: string;
  balance: number;
  netEarnings: number;
  nextTurn: Turn;
  musicOn: boolean;
  earnings: EarningsPoint[];
  movements: Movement[];
  tutorialSeen: boolean;
  wins: number;
  losses: number;
  streak: number;
  group: ClosedGroup | null;
  groupComp?: GroupCompetition | null;
  /** v199: other players' verified scores used by the invented rivals of the saved competition. */
  groupSamples?: Record<string, RivalSample[]>;
  leagues?: LeagueState;
  playCounts?: Record<string, number>;
  bestScores?: Record<string, number>;
};

const VALID_SCREENS: Screen[] = ["welcome", "avatar-setup", "home", "group", "game", "profile", "legal", "ranking", "settings"];

function isScreen(value: unknown): value is Screen {
  return typeof value === "string" && VALID_SCREENS.includes(value as Screen);
}

const AVATARS = Array.from({ length: PORTRAIT_COUNT }, (_, i) => portraitSrc(i + 1));
/**
 * v124 · Where each portrait's face is (percent of the square image). The 2:1 picker tiles crop to that band and
 * zoom in around the face, so every tile shows the character's face instead of its chest.
 */
/** v168: the picker sheet shows the 16 portraits whole, as squares in a 4 × 4 grid (no head cut off at the top). */
const avatarTile = (src: string) => src;
/** v170: the tiles are 9:16, cut from the square portraits; horizontal focus (%) where the face is off-centre. */
const AVATAR_TILE_FOCUS: Record<number, number> = { 0: 42, 7: 72 };
/** 192 px version of a built-in portrait for small spots (nav, profile strip); custom photos pass through. */
const smallAvatar = (src: string) => portraitCrop(src, "-s");
const START_BALANCE = 25;
const APP_ITERATION = "v12";
const STORAGE_KEY = `skill-arena-${APP_ITERATION}`;
const TUTORIAL_KEY = `skill-arena-color-tutorial-${APP_ITERATION}`;

function euro(value: number) {
  return formatMoney(value);
}

function movementLabel(movement: Movement) {
  if (!movement.key) return movement.label.replace(/\s*\bdemo\b/gi, "").trim();
  // v152: by id over the whole registry, so the history still names games that are no longer listed (Roulette).
  const game = movement.gameId ? getGameDefinition(movement.gameId) : undefined;
  return t(movement.key, { ...movement.vars, ...(game ? { game: gameName(game) } : {}) });
}

const BLOCKED_DEMO_NAMES = new Set(["admin", "skillarena", "skill_arena", "soporte", "support"]);

const foldName = (value: string) => value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** v178: names other players already use — the sample ranking players, the simulated group members, the league and
 * game rivals — count as taken, like the reserved ones (a server registry replaces this when identity is real). */
const TAKEN_NAMES = new Set([
  ...BLOCKED_DEMO_NAMES, ...SAMPLE_RANKING_NAMES, ...DEMO_MEMBERS.map((m) => m.name), ...RIVALS.flat(), ...GAMES.map((g) => g.rivalName),
].map(foldName));

/** Taken: a reserved name or one another player uses; the format rule is reported separately. */
function isDemoNameTaken(value: string) {
  return TAKEN_NAMES.has(foldName(value));
}

function isDemoNameAvailable(value: string) {
  const clean = value.trim();
  // Any script (Latin, Cyrillic, Arabic, Devanagari, Han…): names stay local to this browser.
  if (!/^[\p{L}\p{M}\p{N}_ ]{2,18}$/u.test(clean) || /\s{2,}/.test(clean)) return false;
  return !isDemoNameTaken(clean);
}

async function compactAvatarSource(source: string) {
  if (!source.startsWith("data:image/")) return source;

  return new Promise<string>((resolve) => {
    const image = new Image();

    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          resolve(source);
          return;
        }

        ctx.fillStyle = "#dce6f4";
        ctx.fillRect(0, 0, 256, 256);

        const scale = Math.max(256 / image.width, 256 / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        const x = (256 - width) / 2;
        const y = (256 - height) / 2;

        ctx.drawImage(image, x, y, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      } catch {
        resolve(source);
      }
    };

    image.onerror = () => resolve(source);
    image.src = source;
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function drawCrop(
  canvas: HTMLCanvasElement,
  source: string,
  zoom: number,
  offsetX: number,
  offsetY: number
) {
  const image = new Image();
  image.onload = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const scale = Math.max(size / image.width, size / image.height) * zoom;
    const width = image.width * scale;
    const height = image.height * scale;
    const maxX = Math.max(0, (width - size) / 2);
    const maxY = Math.max(0, (height - size) / 2);
    const x = (size - width) / 2 + offsetX * maxX;
    const y = (size - height) / 2 + offsetY * maxY;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#dce6f4";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, x, y, width, height);
  };
  image.src = source;
}

async function cropAvatarSource(
  source: string,
  zoom: number,
  offsetX: number,
  offsetY: number
) {
  return new Promise<string>((resolve) => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        resolve(source);
        return;
      }

      const scale = Math.max(256 / image.width, 256 / image.height) * zoom;
      const width = image.width * scale;
      const height = image.height * scale;
      const maxX = Math.max(0, (width - 256) / 2);
      const maxY = Math.max(0, (height - 256) / 2);

      ctx.fillStyle = "#dce6f4";
      ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(
        image,
        (256 - width) / 2 + offsetX * maxX,
        (256 - height) / 2 + offsetY * maxY,
        width,
        height
      );

      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };

    image.onerror = () => resolve(source);
    image.src = source;
  });
}

/** The player's own id inside a local group competition. */
const GROUP_YOU = "you";

export default function DemoApp() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [onboarded, setOnboarded] = useState(false);
  const [provider, setProvider] = useState<Provider>(null);
  /**
   * v191 · Registration as it will work for real players. When the player has signed in with a provider and the
   * server keeps accounts (AUTH_SECRET + DATABASE_URL), name, avatar and balance live on the server: "pending" until
   * the player chooses a name, then the account. Otherwise (null) everything stays on this device, as before.
   */
  const [serverAccount, setServerAccount] = useState<null | "pending" | { id: string; name: string; avatar: number }>(null);
  /** v196: the signed-in player's decision about measurement (null: no server account, so nothing to decide). */
  const [measurement, setMeasurement] = useState<boolean | null>(null);
  /** v199: scores of other players' verified matches taken by the invented rivals of the local competition. */
  const [groupSamples, setGroupSamples] = useState<Record<string, RivalSample[]>>({});
  const [serverNameTaken, setServerNameTaken] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [avatarId, setAvatarId] = useState(0);
  const [avatarSrc, setAvatarSrc] = useState(AVATARS[0]);
  useEffect(() => { setPlayerAvatar(portraitCrop(avatarSrc, "")); }, [avatarSrc]);
  // v173: the owner chose «Telemetría» (citron); the preview themes are gone — clear any left in this session.
  useEffect(() => {
    try { sessionStorage.removeItem("gg.tema171"); sessionStorage.removeItem("gg.tema"); } catch { /* storage blocked */ }
    delete document.documentElement.dataset.tema;
  }, []);
  // v154: the avatar setup opens on an empty portrait; no pre-filled face until the player picks or uploads one.
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);
  const [avatarSection, setAvatarSection] = useState<"profile" | "ranking" | "notices">("profile");
  /** v224: the avatar editor was opened from Avatar › Perfil, so finishing it returns there. */
  const editingFromProfileRef = useRef(false);
  const [avatarError, setAvatarError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  // v164: the big portrait (and its ring) stays hidden until the first image has loaded — no empty ring flashes.
  const [portraitReady, setPortraitReady] = useState(false);
  const portraitImgRef = useCallback((img: HTMLImageElement | null) => { if (img?.complete && img.naturalWidth > 0) setPortraitReady(true); }, []);
  // Avatar sheet (v121): the 16 portraits fill the phone screen as 8 rows × 2 columns.
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement>(null);
  const avatarMenuTriggerRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!avatarMenuOpen) return;
    const menu = avatarMenuRef.current;
    (menu?.querySelector<HTMLButtonElement>("button[aria-pressed='true']") ?? menu?.querySelector<HTMLButtonElement>("button"))?.focus({ preventScroll: true });
    const trigger = avatarMenuTriggerRef.current;
    return () => trigger?.focus({ preventScroll: true });
  }, [avatarMenuOpen]);
  // Welcome: live providers start the real sign-in; the others explain that they are not active yet.
  const [providerNotice, setProviderNotice] = useState<AuthProviderInfo | null>(null);
  const [authProviders, setAuthProviders] = useState<AuthProviderId[]>([]);
  const [authMessage, setAuthMessage] = useState<MessageKey | "">("");
  /** v219 (owner: screens flashed for an instant on opening): nothing is shown until the saved state and the
   * session (and its account) are known, so the first screen painted is the right one. */
  const [authChecked, setAuthChecked] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setAuthChecked(true), 4000); // a slow network never hides the app for good
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    const outcome = params.get("auth");
    if (outcome) {
      params.delete("auth"); params.delete("reason");
      const q = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : "") + window.location.hash);
    }
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { providers?: AuthProviderId[]; session?: { provider: AuthProviderId; name: string } | null } | null) => {
        if (!alive || !data) return;
        setAuthProviders(Array.isArray(data.providers) ? data.providers : []);
        const s = data.session;
        if (s && AUTH_PROVIDERS.some((p) => p.id === s.provider)) {
          setProvider(s.provider);
          return loadServerAccount(outcome === "ok", s.name);
        } else if (outcome === "error" || outcome === "unavailable") {
          setAuthMessage(outcome === "error" ? "welcome.authFailed" : "welcome.authUnavailable");
        }
      })
      .catch(() => {})
      .finally(() => { if (alive) setAuthChecked(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!authMessage) return;
    const id = window.setTimeout(() => setAuthMessage(""), 6000);
    return () => window.clearTimeout(id);
  }, [authMessage]);
  function chooseProvider(p: AuthProviderInfo) {
    if (authProviders.includes(p.id)) {
      setProviderNotice(null);
      assignTop(`/api/auth/${p.id}/start`); // v179: the whole window, also from the desktop frame
      return;
    }
    setProviderNotice(p);
  }
  useEffect(() => {
    if (!providerNotice) return;
    const id = window.setTimeout(() => setProviderNotice(null), 6000);
    return () => window.clearTimeout(id);
  }, [providerNotice]);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const cropDragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const matchStartLockRef = useRef(false);
  const [startingGameId, setStartingGameId] = useState<string | null>(null);
  const [matchStartError,setMatchStartError]=useState("");
  const settledMatchesRef=useRef(new Set<string>());
  const [balance, setBalance] = useState(START_BALANCE);
  const [netEarnings, setNetEarnings] = useState(0);
  const [nextTurn, setNextTurn] = useState<Turn>("create");
  const [musicOn, setMusicOn] = useState(true);
  const [earnings, setEarnings] = useState<EarningsPoint[]>([{ label: "Inicio", value: 0 }]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [tutorialSeen, setTutorialSeen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<GameMeta>(GAMES[0]);
  const resultPointerReadyRef = useRef(false);
  const [selectedStake, setSelectedStake] = useState<number>(0);
  const [selectedMode, setSelectedMode] = useState<MatchMode>("create");
  const [ghostEnabled, setGhostEnabled] = useState(true);
  const [activeGame, setActiveGame] = useState(false);
  const [gameKey, setGameKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [resultActionsReady, setResultActionsReady] = useState(false);
  useEffect(() => {
    setResultActionsReady(false);
    if (!result) return;
    const timer = window.setTimeout(() => setResultActionsReady(true), 350);
    return () => window.clearTimeout(timer);
  }, [result]);
  const [attemptSummary, setAttemptSummary] = useState<GameResult | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [wins, setWins] = useState(0);
  const [leagues, setLeagues] = useState<LeagueState>({});
  /** v168: matches started per game, for "Tu selección" in the catalogue. */
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  /** v219 (owner): «Tu selección» holds only the games this player has played, most played first (ties: catalogue
   * order). The counts are kept on the device and, with an account, on the server (they come back after signing in
   * again or on another device). */
  const favoriteGames = useMemo(() => GAMES.filter((g) => g.enabled && (playCounts[g.id] ?? 0) > 0)
    .sort((a, b) => (playCounts[b.id] ?? 0) - (playCounts[a.id] ?? 0)).map((g) => g.id), [playCounts]);
  const [bestScores, setBestScores] = useState<Record<string, number>>({});
  // v153: the studio proposal opens from a small tab at the top left of the catalogue.
  const [proposing, setProposing] = useState(false);
  /** v158: the first tap on "Enviar juego" shows a one-off welcome box before the submission form. */
  /** v171: «Enviar juego» opens a short screen (earn money) and then the steps, before the submission form. */
  const [studioWelcome, setStudioWelcome] = useState(false);
  /** v233: bumped by the logo to put the current tab back at its start (remounts its content). */
  const [tabStart, setTabStart] = useState(0);
  const lastTabRef = useRef<Screen>("home");
  const studioOpenRef = useRef(false);
  studioOpenRef.current = studioWelcome || proposing;
  if (screen === "home" || screen === "group" || screen === "profile") lastTabRef.current = screen;
  /** v171: the balance chip opens a wallet panel to add or withdraw money. */
  const [walletOpen, setWalletOpen] = useState(false);
  useEffect(() => { setWalletOpen(false); }, [screen]);
  /** Simulated rival for the match in progress (demo leagues); null outside league duels. */
  const [leagueMatch, setLeagueMatch] = useState<{ gameId: string; rival: LeagueRival; tier: LeagueTier } | null>(null);
  const [leagueOutcome, setLeagueOutcome] = useState<{ won: boolean; record: LeagueRecord; rival: LeagueRival; score: number } | null>(null);
  const [losses, setLosses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [group, setGroup] = useState<ClosedGroup | null>(null);
  const [matchScope, setMatchScope] = useState<MatchScope>("duel");
  const [matchTargetScore, setMatchTargetScore] = useState(GAMES[0].rivalScore);
  /** v174: tie-break for the result screen — the best rival's time when scores are equal (group: its fastest
   * equal rival; league: the simulated rival's reference time). Null keeps the older rule (a tie is no victory). */
  const [matchTargetTime, setMatchTargetTime] = useState<number | null>(null);
  const [showWinAnimation, setShowWinAnimation] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  /** v128: the group competition in progress (pure rules in lib/groupCompetition.ts), saved so it survives a restart. */
  const [groupComp, setGroupComp] = useState<GroupCompetition | null>(null);
  const [groupMatch, setGroupMatch] = useState(-1);
  /** v217: looking for a rival group (offline: an invented one appears after a short search). */
  const [rivalSearch, setRivalSearch] = useState(false);
  const rivalSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (rivalSearchTimerRef.current) clearTimeout(rivalSearchTimerRef.current); }, []);
  const [isLoaded, setIsLoaded] = useState(false);
  const [pendingJoinCode, setPendingJoinCode] = useState("");
  const [groupJoinError, setGroupJoinError] = useState("");
  // v179: phones play phones, computers play computers (lib/platform.ts); known after mount.
  const [platform, setPlatform] = useState<Platform>("mobile");
  useEffect(() => { setPlatform(currentPlatform()); }, []);
  const freshOnboardingRef = useRef(false);
  useI18n();
  const settings = useSettings();
  /** v199: the header globe — online (real players) or offline (local group with invented rivals). */
  const offline = !settings.online;
  // v218 (owner): standings of the player's groups at the bottom of the avatar tab. Offline: the local group; online:
  // the groups on the server (latest competition of each), read when the tab opens.
  const [serverGroupTables, setServerGroupTables] = useState<GroupTable[] | null>(null);
  const accountIdForTables = typeof serverAccount === "object" && serverAccount ? serverAccount.id : null;
  // v230 · in-app notices (good news only) for a signed-in, online account; see components/NoticeCenter.tsx.
  const noticesOn = !offline && accountIdForTables !== null;
  const notices = useNotices(noticesOn, screen);
  useEffect(() => {
    if (screen !== "profile" || offline || !accountIdForTables) return;
    let stop = false;
    void (async () => {
      try {
        const r = await fetch("/api/groups", { cache: "no-store" });
        if (!r.ok) return;
        const d = (await r.json()) as { groups?: { id: string; name: string }[]; competitions?: { groupIds: string[]; mode: string; status: string; state?: unknown }[] };
        const face = (avatar: unknown) => (typeof avatar === "string" && avatar ? avatar : portraitSrc(Math.max(1, Number(avatar) || 1), "-s"));
        const tables = (d.groups ?? []).map((g) => {
          const k = (d.competitions ?? []).find((c) => c.groupIds.includes(g.id) && (c.status === "running" || c.status === "finished"));
          const raw = k ? (k.mode === "group" ? k.state : (k.state as { comp?: unknown } | null)?.comp) : null;
          const competition = isGroupCompetition(raw) ? { ...raw, players: raw.players.map((p) => ({ ...p, avatar: face(p.avatar) })) } : null;
          return { id: g.id, name: g.name, competition, you: accountIdForTables };
        });
        if (!stop) setServerGroupTables(tables);
      } catch { /* the section stays as it was */ }
    })();
    return () => { stop = true; };
  }, [screen, offline, accountIdForTables]);
  const groupTables: GroupTable[] | null = offline || !accountIdForTables
    ? (group ? [{ id: group.id, name: group.name, competition: groupComp, you: GROUP_YOU }] : [])
    : serverGroupTables;
  // v210: games with a match of the player's own still to play (the next match of the group competition in progress).
  const pendingGames = useMemo(() => {
    const out = new Set<string>();
    const next = groupComp && !groupComp.finished ? groupComp.matches[nextGroupMatch(groupComp, GROUP_YOU)] : undefined;
    if (next && next.gameId !== RANDOM_GAME) out.add(next.gameId);
    return out;
  }, [groupComp]);
  const [doc, setDoc] = useState<DocId | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | "reset" | "delete">(null);
  const [notice, setNotice] = useState("");
  // v213: switching Online/Offline shows the mode in the middle of the screen for a moment.
  const [modeFlash, setModeFlash] = useState<"online" | "offline" | null>(null);
  useEffect(() => {
    if (!modeFlash) return;
    const id = setTimeout(() => setModeFlash(null), 1400);
    return () => clearTimeout(id);
  }, [modeFlash]);
  // Responsible play: optional reminder after N minutes in the app (Settings).
  const [reminderDue, setReminderDue] = useState(false);
  const reminderAnchorRef = useRef(0);
  useEffect(() => {
    initLocale();
    initSettings();
    reminderAnchorRef.current = Date.now();
  }, []);
  useEffect(() => {
    if (!settings.reminderMinutes) {
      setReminderDue(false);
      return undefined;
    }
    const check = () => {
      if (Date.now() - reminderAnchorRef.current >= settings.reminderMinutes * 60_000) setReminderDue(true);
    };
    check();
    const timer = window.setInterval(check, 15_000);
    return () => window.clearInterval(timer);
  }, [settings.reminderMinutes]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Cada visita nueva (pestaña nueva al pulsar el enlace) empieza en el login inicial.
    // Recargar la misma pestaña conserva la sesión; `?keep=1` desactiva el reinicio.
    let sessionLive = false;
    try {
      sessionLive = window.sessionStorage.getItem("ga-session-live") === "1";
      window.sessionStorage.setItem("ga-session-live", "1");
    } catch {
      sessionLive = false;
    }
    const resetMode = params.get("reset") === "1" || (params.get("keep") !== "1" && params.get("fresh") !== "1" && !sessionLive);
    const freshMode = !resetMode && params.get("fresh") === "1";
    const joinCode = (params.get("join") ?? "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);

    setPendingJoinCode(joinCode);
    freshOnboardingRef.current = freshMode;

    if (resetMode) {
      safeStorage.keys().filter((key) => key.startsWith("skill-arena-")).forEach((key) => safeStorage.removeItem(key));

      setOnboarded(false);
      setProvider(null);
      setPlayerName("");
      const randomAvatar = Math.floor(Math.random() * AVATARS.length);
      setAvatarId(randomAvatar);
      setAvatarSrc(AVATARS[randomAvatar]);
      setAvatarEditorOpen(true);
      setAvatarError("");
      setBalance(START_BALANCE);
      setNetEarnings(0);
      setNextTurn("create");
      setMusicOn(true);
      setEarnings([{ label: "Inicio", value: 0 }]);
      setMovements([]);
      setTutorialSeen(false);


      setWins(0);
      setLosses(0);
      setStreak(0);
      setGroup(null);
      cancelRivalSearch();
    setGroupComp(null);
      setScreen("welcome");
      setIsLoaded(true);
      return;
    }

    // En desarrollo queremos probar siempre el flujo completo desde cero.
    // En producción, el onboarding y el tutorial se recuerdan normalmente.
    if (process.env.NODE_ENV === "development" && !freshMode) {
      setOnboarded(false);
      setProvider(null);
      setPlayerName("");
      const randomAvatar = Math.floor(Math.random() * AVATARS.length);
      setAvatarId(randomAvatar);
      setAvatarSrc(AVATARS[randomAvatar]);
      setAvatarEditorOpen(true);
      setAvatarError("");
      setScreen("welcome");
      setTutorialSeen(false);


      setGroup(null);
      setGroupComp(null);
      setIsLoaded(true);
      return;
    }

    let restoredOnboarded = false;
    const raw = safeStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const data = JSON.parse(raw) as Partial<PersistedState>;
        if (data.onboarded) {
          restoredOnboarded = true;
          setOnboarded(true);
          setScreen(joinCode ? "group" : "home");
        }
        if (AUTH_PROVIDERS.some((p) => p.id === data.provider)) {
          setProvider(data.provider as AuthProviderId);
        }
        if (typeof data.playerName === "string") {
          setPlayerName(data.playerName);
        }
        if (typeof data.avatarId === "number") {
          const nextAvatarId = Math.max(
            0,
            Math.min(AVATARS.length - 1, data.avatarId)
          );
          setAvatarId(nextAvatarId);
          setAvatarSrc(AVATARS[nextAvatarId]);
        }
        if (typeof data.avatarSrc === "string" && data.avatarSrc) {
          // v159: a saved built-in portrait is brought to the current image version (no stale cached face).
          setAvatarSrc(portraitCrop(data.avatarSrc, ""));
          if (data.avatarSrc.startsWith("data:image/")) {
            void compactAvatarSource(data.avatarSrc).then(setAvatarSrc);
          }
        }
        if (typeof data.balance === "number") setBalance(data.balance);
        if (typeof data.netEarnings === "number") {
          setNetEarnings(data.netEarnings);
        }
        if (
          data.nextTurn === "create" ||
          data.nextTurn === "existing"
        ) {
          setNextTurn(data.nextTurn);
        }
        if (typeof data.musicOn === "boolean") {
          setMusicOn(data.musicOn);
        }
        if (Array.isArray(data.earnings) && data.earnings.length) {
          setEarnings(data.earnings.slice(-20));
        }
        if (Array.isArray(data.movements)) {
          setMovements(data.movements.slice(0, 20));
        }
        if (typeof data.wins === "number") setWins(data.wins);
        if (typeof data.losses === "number") setLosses(data.losses);
        if (typeof data.streak === "number") setStreak(data.streak);
        if (data.group && typeof data.group === "object" && Array.isArray((data.group as ClosedGroup).members)) {
          setGroup(withoutSimulatedMembers(data.group as ClosedGroup));
        }
        if (isGroupCompetition(data.groupComp)) {
          // v181: a competition against the former simulated members is withdrawn; an unfinished one refunds its entry.
          const comp = data.groupComp;
          if (comp.players.some((p) => isSimulatedMemberId(p.id))) {
            const entry = comp.finished ? 0 : comp.config.entryMinor / 100;
            if (entry > 0) {
              const name = (data.group as ClosedGroup | undefined)?.name ?? "";
              setBalance((value) => Number((value + entry).toFixed(2)));
              setMovements((items) => [{ label: t("move.groupRefund", { group: name }), amount: entry, key: "move.groupRefund" as MessageKey, vars: { group: name } }, ...items].slice(0, 20));
            }
          } else {
            setGroupComp(comp);
            if (data.groupSamples && typeof data.groupSamples === "object") setGroupSamples(data.groupSamples);
          }
        }
        if (isLeagueState(data.leagues)) setLeagues(data.leagues);
        if (data.playCounts && typeof data.playCounts === "object") {
          setPlayCounts(Object.fromEntries(Object.entries(data.playCounts).filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v > 0)));
        }
        if (data.bestScores && typeof data.bestScores === "object") {
          setBestScores(Object.fromEntries(Object.entries(data.bestScores).filter(([, v]) => typeof v === "number" && Number.isFinite(v))));
        }
      } catch {}
    }

    setTutorialSeen(safeStorage.getItem(TUTORIAL_KEY) === "1");

    if (freshMode) {
      // Repite solo el onboarding. El resto de la cuenta se conserva hasta
      // que el usuario complete de nuevo su perfil.
      setOnboarded(false);
      setProvider(null);
      setPlayerName("");
      const randomAvatar = Math.floor(Math.random() * AVATARS.length);
      setAvatarId(randomAvatar);
      setAvatarSrc(AVATARS[randomAvatar]);
      setAvatarEditorOpen(true);
      setAvatarError("");
      setScreen("welcome");


    } else if (joinCode && restoredOnboarded) {
      setScreen("group");
    }

    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    // ?fresh=1 is a transient onboarding pass. Do not overwrite the saved
    // account if the tester closes the tab before finishing onboarding.
    if (freshOnboardingRef.current && !onboarded) return;

    const data: PersistedState = {
      onboarded,
      provider,
      playerName,
      avatarId,
      avatarSrc,
      balance,
      netEarnings,
      nextTurn,
      musicOn,
      earnings,
      movements,
      tutorialSeen,
      wins,
      losses,
      streak,
      group,
      groupComp,
      groupSamples,
      leagues,
      bestScores,
      playCounts,
    };
    try {
      safeStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage can be full on mobile; gameplay must continue even if persistence fails.
    }
  }, [isLoaded, onboarded, provider, playerName, avatarId, avatarSrc, balance, netEarnings, nextTurn, musicOn, earnings, movements, tutorialSeen, wins, losses, streak, group, groupComp, groupSamples, leagues, bestScores, playCounts]);

  function toggleSound() {
    const enabled = !musicOn;
    // Apply mute/unlock within the click instead of waiting for a React effect.
    setGameSoundEnabled(enabled, true);
    setMusicOn(enabled);
  }

  useEffect(() => {
    setGameSoundEnabled(musicOn);
  }, [musicOn]);

  useEffect(() => {
    if (screen === "game" && activeGame && musicOn) {
      startGameMusic(selectedGame.id);
      return () => stopGameMusic();
    }

    // Outside a game the lobby plays a calm ambient loop (only once onboarding is done).
    if (musicOn && screen !== "game" && onboarded) {
      startGameMusic("menu");
      return () => stopGameMusic();
    }

    stopGameMusic();
    return undefined;
  }, [screen, activeGame, musicOn, selectedGame.id, onboarded]);

  // Every button gets the same soft tap sound, so the interface feels alive.
  useEffect(() => {
    if (!musicOn) return undefined;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, [role=button]") && !target.closest("canvas, .detGameSurface, .coreGameSurface")) gameTone("tap");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [musicOn]);

  useEffect(() => {
    if (!showWinAnimation) return;
    const timer = window.setTimeout(() => setShowWinAnimation(false), 1350);
    return () => window.clearTimeout(timer);
  }, [showWinAnimation]);

  useEffect(() => {
    if (!cropSource || !cropCanvasRef.current) return;
    drawCrop(
      cropCanvasRef.current,
      cropSource,
      cropZoom,
      cropOffset.x,
      cropOffset.y
    );
  }, [cropSource, cropZoom, cropOffset]);

  useEffect(() => {
    if (!isLoaded) return;

    window.history.replaceState({ skillArenaScreen: screen, avatarSection }, "", `#${screen}`);

    const onPopState = (event: PopStateEvent) => {
      // v233: going back from «Enviar juego» only closes it.
      if (studioOpenRef.current) {
        setStudioWelcome(false);
        setProposing(false);
        return;
      }
      if (screen === "game" && (activeGame || countdown !== null)) {
        window.history.pushState({ skillArenaScreen: "game" }, "", "#game");
        return;
      }

      const target = event.state?.skillArenaScreen;
      if (target === "ranking") {
        window.history.replaceState({ skillArenaScreen: "profile", avatarSection: "ranking" }, "", "#profile");
      }
      setActiveGame(false);
      setCountdown(null);
      setResult(null);
      setAttemptSummary(null);

      setAvatarSection(target === "ranking" || event.state?.avatarSection === "ranking" ? "ranking" : "profile");
      setScreen(target === "ranking" ? "profile" : isScreen(target) ? target : onboarded ? "home" : "welcome");
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isLoaded, onboarded, screen, activeGame, countdown, avatarSection]);


  // v233: the header's height as a CSS variable, so layers such as «Enviar juego» start right under it and leave the
  // GALACTIC GAMES mark reachable.
  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".appHeader");
    if (!head || typeof ResizeObserver === "undefined") return;
    const set = () => document.documentElement.style.setProperty("--gx-head-h", `${Math.round(head.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, [screen]);

  // A new screen starts at the top; coming back from a game restores where the
  // catalogue (or group page) was, so the player does not lose their place.
  const previousScreenRef = useRef<Screen | null>(null);
  const scrollMemoryRef = useRef<Partial<Record<Screen, number>>>({});
  useEffect(() => {
    const onScroll = () => {
      const current = previousScreenRef.current;
      if (current && current !== "game") scrollMemoryRef.current[current] = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const previous = previousScreenRef.current;
    previousScreenRef.current = screen;
    if (previous === null || previous === screen || screen === "game") return;
    window.scrollTo(0, previous === "game" ? (scrollMemoryRef.current[screen] ?? 0) : 0);
  }, [screen]);

  useEffect(() => {
    if (screen !== "game") return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    window.scrollTo(0, 0);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== "game" || countdown === null) return;
    if (countdown === 0) {
      gameTone("good");
      haptic([20, 35, 35]);
      const timer = window.setTimeout(() => {
        setCountdown(null);
        setActiveGame(true);
      }, 360);
      return () => window.clearTimeout(timer);
    }
    gameTone("countdown");
    haptic(8);
    const timer = window.setTimeout(() => setCountdown((value) => value === null ? null : value - 1), 650);
    return () => window.clearTimeout(timer);
  }, [screen, countdown]);

  function navigate(next: Screen, replace = false) {
    setStudioWelcome(false); // v233: «Enviar juego» belongs to the tab it was opened from
    setProposing(false);
    // Keep historical ranking navigation compatible, inside Avatar.
    const target = next === "ranking" ? "profile" : next;
    const section = next === "ranking" ? "ranking" : "profile";
    if (target === "profile") setAvatarSection(section);
    if (target === screen) return;

    const state = { skillArenaScreen: target, avatarSection: section };
    if (replace) window.history.replaceState(state, "", `#${target}`);
    else window.history.pushState(state, "", `#${target}`);
    setScreen(target);
  }

  function leaveGameNow() {
    // A group entry is paid once for the whole competition; leaving a match that has started counts as a loss.
    const entryWasCharged = matchScope !== "group";
    if (matchScope === "group" && activeGame && !result) settleGroupScore(groupForfeit());

    if (selectedStake > 0 && !result && entryWasCharged && !activeGame) {
      setBalance((value) => Number((value + selectedStake).toFixed(2)));
      setMovements((items) => [
        {
          label: `${selectedGame.name} · cancelación local`,
          amount: selectedStake,
          key: "move.refund" as const,
          gameId: selectedGame.id,
        },
        ...items,
      ].slice(0, 20));
    }

    if(!result&&activeGame){setLosses(value=>value+1);setStreak(0);}
    matchStartLockRef.current = false;
    setStartingGameId(null);
    setActiveGame(false);
    setCountdown(null);
    setResult(null);
    setAttemptSummary(null);
    setShowWinAnimation(false);
    setExitConfirmOpen(false);
    navigate(matchScope === "group" ? "group" : "home", true);
  }

  function requestExitGame() {
    if (activeGame || countdown !== null) {
      if (selectedStake === 0) {
        leaveGameNow();
      } else {
        setExitConfirmOpen(true);
      }
      return;
    }

    leaveGameNow();
  }

  const nameAvailable = isDemoNameAvailable(playerName);
  const matchesPlayed = wins + losses;
  const winRate = matchesPlayed ? Math.round((wins / matchesPlayed) * 100) : 0;
  const chartPoints = useMemo(() => {
    if (earnings.length < 2) return "0,50 100,50";
    const extent = Math.max(1, ...earnings.map((point) => Math.abs(point.value)));
    return earnings
      .map((point, index) => {
        const x = (index / (earnings.length - 1)) * 100;
        const y = 50 - (point.value / extent) * 40;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [earnings]);

  /**
   * v233 · «Enviar juego» is a layer over the current tab with its own history entry, so the phone's back gesture (and
   * the browser's back button) closes it and leaves the player where they were (owner, 28-nov-2026).
   */
  function openStudio() {
    setStudioWelcome(true);
    window.history.pushState({ skillArenaScreen: screen, avatarSection, overlay: "studio" }, "", `#${screen}`);
  }
  function closeStudio() {
    if (window.history.state?.overlay === "studio") window.history.back(); // the popstate below closes it
    else { setStudioWelcome(false); setProposing(false); }
  }

  /**
   * v233 · The GALACTIC GAMES mark at the top left takes the player to the start of the tab they are in (Juegos,
   * Grupos or the avatar tab), closing whatever is open over it; from a screen outside the tabs (Ajustes), to the start
   * of the last tab (owner, 28-nov-2026).
   */
  function goToTabStart() {
    const tab: Screen = screen === "home" || screen === "group" || screen === "profile" ? screen : lastTabRef.current;
    setStudioWelcome(false);
    setProposing(false);
    setWalletOpen(false);
    setDoc(null);
    if (tab === "profile") setAvatarSection("profile");
    setTabStart((n) => n + 1);
    if (window.history.state?.overlay) window.history.replaceState({ skillArenaScreen: tab, avatarSection: "profile" }, "", `#${tab}`);
    if (tab !== screen) navigate(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * Wallet. `amount` is what the player gives: euros when depositing, cosmicoins when withdrawing; v191: the 5 %
   * commission comes off (lib/wallet.ts). With a server account the server applies it and returns the balance.
   */
  async function moveMoney(direction: 1 | -1, amount: number) {
    if (!(amount > 0) || (direction < 0 && balance < amount)) return;
    if (serverAccount && serverAccount !== "pending") {
      try {
        const r = await fetch("/api/wallet", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ direction: direction > 0 ? "deposit" : "withdraw", amount_minor: Math.round(amount * 100), key: crypto.randomUUID().replace(/-/g, "") }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) { gameTone("bad"); return; }
        setBalance(data.balanceMinor / 100);
        setMovements((m) => [direction > 0
          ? { label: "Ingreso", amount: data.movement.amountMinor / 100, key: "move.deposit" as const }
          : { label: "Retirada", amount: data.movement.amountMinor / 100, key: "move.withdraw" as const }, ...m]);
        gameTone("good");
        haptic(8);
      } catch {
        gameTone("bad");
      }
      return;
    }
    if (direction > 0) amount = exchange(amount).net;
    setBalance((b) => Number((b + direction * amount).toFixed(2)));
    setMovements((m) => [direction > 0
      ? { label: "Ingreso", amount, key: "move.deposit" as const }
      : { label: "Retirada", amount: -amount, key: "move.withdraw" as const }, ...m]);
    gameTone("good");
    haptic(8);
  }

  function updateClosedGroup(patch: { name?: string; image?: string | null }) {
    setGroup((g) => {
      if (!g) return g;
      const next = { ...g };
      if (patch.name) next.name = patch.name;
      if (patch.image === null) delete next.image;
      else if (patch.image) next.image = patch.image;
      return next;
    });
  }

  function continueWithoutProvider() {
    if (provider) void fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    setProvider(null);
    const firstAvatar = Math.floor(Math.random() * AVATARS.length);
    setAvatarId(firstAvatar);
    setAvatarSrc(AVATARS[firstAvatar]);
    setAvatarEditorOpen(false);
    setAvatarError("");
    navigate("avatar-setup");
  }

  function handleAvatarUpload(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;

    if (file.size > 8 * 1024 * 1024) {
      setAvatarError(t("identity.imageTooBig"));
      return;
    }

    setAvatarError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCropSource(reader.result);
        setCropZoom(1);
        setCropOffset({ x: 0, y: 0 });
      }
    };
    reader.readAsDataURL(file);
  }

  async function applyAvatarCrop() {
    if (!cropSource) return;

    const cropped = await cropAvatarSource(
      cropSource,
      cropZoom,
      cropOffset.x,
      cropOffset.y
    );

    setAvatarSrc(cropped);
    setCropSource(null);
  }

  function moveCrop(clientX: number, clientY: number) {
    const drag = cropDragRef.current;
    if (!drag) return;

    setCropOffset({
      x: clamp(drag.ox + (clientX - drag.x) / 110, -1, 1),
      y: clamp(drag.oy + (clientY - drag.y) / 110, -1, 1),
    });
  }

  /** v191 · Reads the signed-in player's server account; falls back to this device when accounts are not available. */
  /** v219: one more match of this game — on the device and, with an account, on the server (fire and forget). */
  function countPlay(gameId: string) {
    setPlayCounts((counts) => ({ ...counts, [gameId]: (counts[gameId] ?? 0) + 1 }));
    if (typeof serverAccount === "object" && serverAccount) {
      void fetch("/api/account/plays", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ add: gameId }) }).catch(() => {});
    }
  }
  /** v219: the account's counts come back from the server; counts this device had before are kept (the higher wins). */
  async function syncPlayCounts() {
    try {
      const r = await fetch("/api/account/plays", { cache: "no-store" });
      if (!r.ok) return;
      const server = ((await r.json()) as { counts?: Record<string, number> }).counts ?? {};
      setPlayCounts((local) => {
        const ahead = Object.fromEntries(Object.entries(local).filter(([id, n]) => n > (server[id] ?? 0)));
        if (Object.keys(ahead).length) {
          void fetch("/api/account/plays", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ atLeast: ahead }) }).catch(() => {});
        }
        return { ...server, ...ahead };
      });
    } catch { /* the device's counts stay */ }
  }

  async function loadServerAccount(justSignedIn: boolean, providerName: string) {
    const toLocal = () => {
      if (!justSignedIn) return;
      setPlayerName((name) => name || providerName);
      setScreen((current) => (current === "welcome" ? "avatar-setup" : current));
    };
    try {
      const r = await fetch("/api/account", { cache: "no-store" });
      if (!r.ok) return toLocal();
      const data = (await r.json()) as { account: { id: string; name: string; avatar: number; balanceMinor: number } | null };
      if (!data.account) {
        setServerAccount("pending");
        setPlayerName((name) => name || providerName);
        setScreen((current) => (current === "welcome" || current === "home" ? "avatar-setup" : current));
        return;
      }
      const a = data.account;
      setServerAccount({ id: a.id, name: a.name, avatar: a.avatar });
      void syncPlayCounts();
      setPlayerName(a.name);
      setAvatarSrc(AVATARS[a.avatar - 1] ?? AVATARS[0]);
      setBalance(a.balanceMinor / 100);
      setOnboarded(true);
      // v216 (owner): opening the app with an account already loaded shows its own start screen ("Hola de nuevo"),
      // with a way to use another account; right after signing in, straight to the games.
      setScreen((current) => (current === "welcome" || current === "avatar-setup" ? (justSignedIn ? "home" : "welcome-back") : current));
    } catch {
      toLocal();
    }
  }

  /** v191 · Portrait number kept on the server (custom photos stay on this device). */
  const serverAvatarIndex = () => {
    const i = AVATARS.indexOf(avatarSrc);
    return i >= 0 ? i + 1 : typeof serverAccount === "object" && serverAccount ? serverAccount.avatar : 1;
  };

  async function completeAvatar() {
    const clean = playerName.trim().replace(/\s+/g, " ").slice(0, 18);
    if (!isDemoNameAvailable(clean)) return;
    if (serverAccount) {
      // v191: the server decides whether the name is free; the account (or the change) is saved there.
      if (accountBusy) return;
      setAccountBusy(true);
      setServerNameTaken("");
      try {
        const creating = serverAccount === "pending";
        const r = await fetch("/api/account", {
          method: creating ? "POST" : "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(creating
            ? { name: clean, avatar: serverAvatarIndex(), platform }
            : { ...(clean !== serverAccount.name ? { name: clean } : {}), avatar: serverAvatarIndex() }),
        });
        const data = await r.json().catch(() => ({}));
        if (r.status === 409 && data.error === "NAME_TAKEN") { setServerNameTaken(clean); return; }
        if (!r.ok || !data.account) { setAvatarError(t("identity.accountFailed")); return; }
        setServerAccount({ id: data.account.id, name: data.account.name, avatar: data.account.avatar });
        setBalance(data.account.balanceMinor / 100);
        if (creating) setMovements([]);
      } catch {
        setAvatarError(t("identity.accountFailed"));
        return;
      } finally {
        setAccountBusy(false);
      }
    }
    setPlayerName(clean);
    setOnboarded(true);
    freshOnboardingRef.current = false;
    if (editingFromProfileRef.current) {
      editingFromProfileRef.current = false;
      setAvatarSection("profile");
      navigate("profile", true);
      return;
    }
    navigate(pendingJoinCode ? "group" : "home", true);
  }

  const {persistentTraining,liveModes}=usePublicMatchAvailability(isLoaded&&onboarded,screen==="home"&&!offline,selectedStake);
  /** v203: Offline plays every duel against an invented rival, like the local groups: no server pairing decisions. */
  const serverMode = offline ? false : persistentTraining;
  /** v203: the match now open is played against invented rivals (Offline duel or local group): kept out of pairing. */
  const soloMatchRef = useRef(false);
  usePendingMatchResolution(screen==="game"&&result!==null,attemptSummary,finishMatch);


  async function startMatch(gameOverride?: GameMeta) {
    const game = gameOverride ?? selectedGame;
    // v200: a game that is never for money (Roulette) is always played without entry, whatever entry is selected.
    const stake = playableForMoney(game) && !offline ? selectedStake : 0; // v203: Offline never moves money
    const mode = serverMode ? (liveModes[game.id]??"create") : modeForStake(game, stake as Stake, nextTurn);

    if (matchStartLockRef.current || stake > balance) return;
    // v189: games of chance are never played for money (no licence); the server refuses it too.
    if (stake > 0 && !playableForMoney(game)) return;
    if(serverMode && stake>0 && game.competition.verification!=="server-replay"){
      setMatchStartError(t("home.localOnly"));return;
    }
    setMatchStartError("");

    matchStartLockRef.current = true;
    setStartingGameId(game.id);
    soloMatchRef.current = offline;
    setNextPairing(offline ? "solo" : "public");
    // v203: Offline, the invented rival plays a real verified match of another player of this game, when there is one.
    const sample = offline ? pickSample((await fetchSamplesFor([game.id]))[game.id]) : null;
    countPlay(game.id);

    setSelectedGame(game);
    setSelectedStake(stake);
    setSelectedMode(mode);
    setGhostEnabled(mode === "existing");
    setMatchScope("duel");
    setLeagueOutcome(null);
    let rivalPortrait: string | undefined;
    if (!serverMode) {
      // Demo league matchmaking: a simulated rival of the player's tier in this game.
      const record = leagues[game.id] ?? emptyLeague();
      const drawn = leagueRival(game, record);
      const rival = sample && !drawn.balanceGoal ? { ...drawn, target: sample.score, timeMs: sample.timeMs ?? drawn.timeMs } : drawn;
      rivalPortrait = portraitCrop(rival.avatar, "");
      setLeagueMatch({ gameId: game.id, rival, tier: record.tier });
      setMatchTargetScore(rival.balanceGoal ? game.rivalScore : rival.target);
    } else {
      setLeagueMatch(null);
      setMatchTargetScore(1_000_000_000);
    }
    setShowWinAnimation(false);
    setExitConfirmOpen(false);

    setBalance((b) => Number((b - stake).toFixed(2)));
    if (stake > 0) {
      setMovements((items) => [
        { label: `${game.name} · entrada`, amount: -stake, key: "move.entry" as const, gameId: game.id },
        ...items,
      ].slice(0, 20));
    }

    // v165: the game opens only once its code and every picture it shows (backdrop, art, rival portrait) are ready.
    void loadGameAssets(game, [rivalPortrait, portraitCrop(avatarSrc, "")]).then(() => {
      setResult(null);
      setAttemptSummary(null);
      setActiveGame(false);
      setGameKey((k) => k + 1);
      setCountdown(3);
      gameTone("countdown");
      haptic(12);
      navigate("game");
    });
  }

  function settleLeague(won: boolean, score: number) {
    if (!leagueMatch) return;
    const { gameId, rival } = leagueMatch;
    const record = recordLeagueResult(leagues[gameId] ?? emptyLeague(), won);
    setLeagues((all) => ({ ...all, [gameId]: record }));
    setLeagueOutcome({ won, record, rival, score });
    setLeagueMatch(null);
  }

  function finishMatch(gameResult: GameResult) {
    resultPointerReadyRef.current = false;
    matchStartLockRef.current = false;
    setStartingGameId(null);
    setActiveGame(false);

    if (selectedGame.competition.verification === "server-replay" && gameResult.verified !== true) {
      // A started attempt is lost on disconnect/failed verification, never refunded by UI.
      setLosses(value=>value+1);setStreak(0);
      if (leagueMatch && matchScope === "duel") settleLeague(false, 0);
      setResult({
        ...gameResult,
        won: false,
        score: 0,
        verified: false,
        forfeited: gameResult.forfeited || gameResult.verificationError === "ATTEMPT_FORFEITED",
      });
      return;
    }

    if(gameResult.serverMatch && !soloMatchRef.current){
      setAttemptSummary(gameResult);
      if(gameResult.serverMatch.status==="waiting"){
        setSelectedMode("create");setResult({...gameResult,won:false});return;
      }
      if(settledMatchesRef.current.has(gameResult.serverMatch.matchId))return;
      settledMatchesRef.current.add(gameResult.serverMatch.matchId);
    }

    setAttemptSummary(gameResult);

    const replyAttempt =
      matchScope === "duel" &&
      (selectedMode === "existing" || selectedMode === "waiting");

    // Demo league duel: training matches are decided against the simulated rival of the player's tier.
    const leagueDuel = (!gameResult.serverMatch || soloMatchRef.current) && matchScope === "duel" && leagueMatch !== null && leagueMatch.gameId === selectedGame.id;
    // v174: beating the rival needs a better score; an exact tie goes to whoever was faster (rivals saved without a
    // reference time keep the older rule: a tie is a win).
    const rivalTarget = leagueMatch?.rival.target ?? 0, rivalTime = leagueMatch?.rival.timeMs;
    const beatLeagueRival = leagueDuel && (gameResult.score === rivalTarget
      ? rivalTime === undefined || gameResult.timeMs < rivalTime
      : scoreBeats(selectedGame, gameResult.score, rivalTarget));
    // Time-scored games are decided by the score alone (their run always completes).
    const beatTarget = lowerScoreWins(selectedGame) ? scoreBeats(selectedGame, gameResult.score, matchTargetScore) : gameResult.won || gameResult.score >= matchTargetScore;
    // v207: a solo match (offline duel, local group) is stored for verification only: nobody joins it, so its server
    // pairing never decides the result and is not shown (it would always read "pending" and count as a loss).
    if (soloMatchRef.current) gameResult = { ...gameResult, serverMatch: undefined };
    const didWin = gameResult.serverMatch
      ? gameResult.serverMatch.winnerSlot === gameResult.serverMatch.slot
      : matchScope === "group"
        ? (lowerScoreWins(selectedGame) ? gameResult.score < matchTargetScore : gameResult.score > matchTargetScore)
          // v174: an equal score is decided by time (faster wins), as in the standings; older competitions: no victory.
          || (gameResult.score === matchTargetScore && matchTargetTime !== null && gameResult.timeMs < matchTargetTime)
        : selectedStake === 0
          ? leagueDuel ? beatLeagueRival : gameResult.won
          : replyAttempt
            ? beatTarget
            : false;
    const resolvedResult = { ...gameResult, won: didWin };
    if (gameResult.verified !== false && !gameResult.forfeited && Number.isFinite(gameResult.score)) {
      setBestScores((best) => (isBetterScore(selectedGame, gameResult.score, best[bestScoreKey(selectedGame)]) ? { ...best, [bestScoreKey(selectedGame)]: gameResult.score } : best));
    }
    const leagueResolved = leagueDuel && (selectedStake === 0 || replyAttempt);
    if (leagueResolved && gameResult.serverMatch?.reason !== "exact-tie") settleLeague(didWin, gameResult.score);
    // v218: every other match won in this game (public, group, a league duel still waiting) also counts for its tier.
    else if (didWin && gameResult.serverMatch?.reason !== "exact-tie") {
      const id = selectedGame.id;
      setLeagues((all) => ({ ...all, [id]: recordLeagueResult(all[id] ?? emptyLeague(), true) }));
    }
    setAttemptSummary(resolvedResult);
    if(gameResult.serverMatch?.reason==="exact-tie"){
      setResult(resolvedResult);
      if(selectedStake>0)setBalance(value=>Number((value+selectedStake).toFixed(2)));
      syncServerBalance();
      return;
    }
    // Balance games (slot, roulette) do not celebrate a "challenge cleared".
    if (didWin && selectedGame.resultMetric !== "fictitious-balance") setShowWinAnimation(true);
    setResult(resolvedResult);

    if (didWin) {
      setWins((value) => value + 1);
      setStreak((value) => value + 1);
      gameTone("win");
      haptic([30, 45, 60]);
    } else {
      setLosses((value) => value + 1);
      setStreak(0);
      gameTone("bad");
      haptic(35);
    }

    if (matchScope === "group" && groupComp) {
      const valid = !(gameResult.verified === false || gameResult.forfeited || !Number.isFinite(gameResult.score));
      // A forfeit has no time (it loses any tie); a played match carries its time for the tie-break.
      settleGroupScore(valid ? gameResult.score : groupForfeit(), valid ? gameResult.timeMs : undefined);
      return;
    }
    if (selectedStake === 0) return;

    const prize = prizeForStake(selectedStake);
    const delta = didWin ? prize - selectedStake : -selectedStake;

    if (didWin && prize > 0) {
      setBalance((value) => Number((value + prize).toFixed(2)));
      setMovements((items) => [
        { label: `${selectedGame.name} · premio`, amount: prize, key: "move.prize" as const, gameId: selectedGame.id },
        ...items,
      ].slice(0, 20));
    }

    const nextValue = Number((netEarnings + delta).toFixed(2));
    setNetEarnings(nextValue);
    setEarnings((points) => [
      ...points,
      { label: `P${points.length}`, value: nextValue },
    ].slice(-20));
    // One green attempt creates exactly one reply opportunity.
    // A blue/purple reply consumes it; purple never generates an extra blue.
    setNextTurn(selectedMode === "create" ? "existing" : "create");
    syncServerBalance();
  }

  /**
   * v233 · With an account, a duel's entry and prize are moved by the server (lib/server/duelMoney.ts): after the
   * result, the balance shown is the server's. The local figure above is only the instant feedback.
   */
  function syncServerBalance() {
    if (!(typeof serverAccount === "object" && serverAccount)) return;
    void fetch("/api/wallet", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && typeof d.balanceMinor === "number") setBalance(d.balanceMinor / 100); })
      .catch(() => undefined);
  }

  function createClosedGroup(name: string, stake: number) {
    const next = createDemoClosedGroup({
      name,
      stake,
      platformLetter: platformLetter(platform),
      playerName: playerName || t("common.you"),
      avatar: avatarSrc,
    });
    setGroup(next);
    gameTone("good");
    haptic(8);
  }

  function joinClosedGroup(code: string) {
    // v179: a group belongs to one platform (its code says which); phones play phones, computers play computers.
    const groupPlatform = codePlatform(code);
    if (groupPlatform && groupPlatform !== platform) {
      setGroupJoinError(t(groupPlatform === "desktop" ? "group.onlyDesktop" : "group.onlyMobile"));
      setPendingJoinCode("");
      gameTone("bad");
      return;
    }
    setGroupJoinError("");
    const next = joinDemoClosedGroup({
      code,
      playerName: playerName || t("common.you"),
      avatar: avatarSrc,
    });

    setGroup(next);
    setPendingJoinCode("");
    gameTone("good");
    haptic(8);
  }


  const groupLook = {
    base: (gameId: string) => getGameDefinition(gameId)?.rivalScore ?? 1000,
    strength: (id: string) => group?.members.find((m) => m.id === id)?.scoreFactor ?? 1,
    samples: groupSamples,
  };
  const lowerWinsIn = (c: GroupCompetition, gameId: string) => c.config.lowerWinsGameIds.includes(gameId);
  /** The worst possible result: an abandoned or unverified group match. */
  function groupForfeit() {
    const m = groupComp?.matches[groupMatch];
    return groupComp && m && lowerWinsIn(groupComp, m.gameId) ? Number.MAX_SAFE_INTEGER : 0;
  }
  /** Pays the group prize (sample balance) when the competition has just ended. */
  function payGroup(c: GroupCompetition) {
    if (!group) return;
    const prize = (c.payouts?.[GROUP_YOU] ?? 0) / 100, entry = c.config.entryMinor / 100;
    const split = typeof c.config.split === "string"
      ? t(c.config.split === "winner" ? "group.splitWinner" : "group.split7030")
      : `${c.config.split.filter((x) => x > 0).join(" · ")} %`;
    if (prize > 0) {
      setBalance((value) => Number((value + prize).toFixed(2)));
      setMovements((items) => [{ label: `${group.name} · ${split}`, amount: prize, key: "move.groupPrize" as const, vars: { group: group.name, split } }, ...items].slice(0, 20));
    }
    const nextValue = Number((netEarnings + prize - entry).toFixed(2));
    setNetEarnings(nextValue);
    setEarnings((points) => [...points, { label: `P${points.length}`, value: nextValue }].slice(-20));
  }
  function updateGroup(next: GroupCompetition) {
    const ended = groupComp !== null && !groupComp.finished && next.finished;
    setGroupComp(next);
    if (ended) payGroup(next);
  }
  function settleGroupScore(score: number, timeMs?: number) {
    if (!groupComp || groupMatch < 0) return;
    updateGroup(playSimulatedMembers(recordGroupScore(groupComp, groupMatch, GROUP_YOU, score, timeMs), GROUP_YOU, groupLook));
    setGroupMatch(-1);
  }
  function cancelRivalSearch() {
    if (rivalSearchTimerRef.current) clearTimeout(rivalSearchTimerRef.current);
    rivalSearchTimerRef.current = null;
    setRivalSearch(false);
  }
  /** v217 · «Buscar grupo rival» offline: after a short search an invented group of the same size appears for the
   * matchday; its players (and our simulated members before the player in a relay) play at once. */
  function findRivalGroup() {
    if (!group || !groupComp || rivalSearch || !roundAwaitingRival(groupComp)) return;
    const comp = groupComp, round = roundAwaitingRival(comp), look = groupLook;
    const usedNames = new Set([...comp.players, ...(comp.rivals ?? []).flatMap((r) => r.players)].map((p) => p.name));
    const usedGroups = new Set([group.name, ...(comp.rivals ?? []).map((r) => r.name)]);
    const groupNames = SAMPLE_GROUP_NAMES.filter((n) => !usedGroups.has(n));
    const rival = inventRivalGroup(`${comp.id}-r${round}`, comp.players.length, SAMPLE_RANKING_NAMES.filter((n) => !usedNames.has(n)), groupNames.length ? groupNames : SAMPLE_GROUP_NAMES, AVATARS);
    setRivalSearch(true);
    rivalSearchTimerRef.current = setTimeout(() => {
      rivalSearchTimerRef.current = null;
      setRivalSearch(false);
      setGroupComp((c) => (c && c.id === comp.id && roundAwaitingRival(c) === round ? playSimulatedMembers(assignRival(c, rival), GROUP_YOU, look) : c));
      gameTone("good");
      haptic(18);
    }, 1800 + Math.floor(Math.random() * 2400));
  }
  function voteGroup() {
    if (groupComp) updateGroup(voteWithSimulatedMembers(groupComp, GROUP_YOU));
  }

  /** Pays the single entry fee and starts the competition with its first match. */
  /**
   * v192 · The red «Borrar» of the leagues and tournaments tab: removes the group and its competition from this device.
   * An unfinished competition first gives back its entry fee, so nobody loses balance by deleting.
   */
  function deleteClosedGroup() {
    if (!group) return;
    const entry = groupComp && !groupComp.finished ? groupComp.config.entryMinor / 100 : 0;
    if (entry > 0) {
      const name = group.name;
      setBalance((value) => Number((value + entry).toFixed(2)));
      setMovements((items) => [{ label: t("move.groupRefund", { group: name }), amount: entry, key: "move.groupRefund" as MessageKey, vars: { group: name } }, ...items].slice(0, 20));
    }
    setGroupComp(null);
    setGroup(null);
  }

  /** v199: an invented rival for the offline group: a reserved sample name, a portrait and its own strength. */
  function addInventedRival() {
    setGroup((g) => {
      if (!g || g.members.length >= 20) return g;
      const used = new Set(g.members.map((m) => m.name));
      const free = SAMPLE_RANKING_NAMES.filter((n) => !used.has(n));
      const name = free[Math.floor(Math.random() * free.length)] ?? `Rival ${g.members.length}`;
      // v200: every rival wears a portrait nobody in the group has (yours included), while there are free ones.
      const taken = new Set(g.members.map((m) => portraitCrop(m.avatar, "")));
      const freeFaces = AVATARS.filter((src) => !taken.has(portraitCrop(src, "")));
      const faces = freeFaces.length ? freeFaces : AVATARS;
      const avatar = faces[Math.floor(Math.random() * faces.length)];
      const id = `bot-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
      return { ...g, members: [...g.members, { id, name, avatar, scoreFactor: Number((0.86 + Math.random() * 0.24).toFixed(3)) }] };
    });
    gameTone("good");
    haptic(8);
  }
  function removeInventedRival(id: string) {
    if (groupComp && !groupComp.finished && groupComp.players.some((p) => p.id === id)) return;
    setGroup((g) => (g ? { ...g, members: g.members.filter((m) => m.isYou || m.id !== id) } : g));
  }
  /** Other players' verified scores for the games of a competition (empty when the server has none or is unreachable). */
  function fetchRivalSamples(config: GroupConfig): Promise<Record<string, RivalSample[]>> {
    return fetchSamplesFor([...new Set([...config.gameIds, ...(config.randomPool ?? [])].filter((id) => id !== RANDOM_GAME))]);
  }
  function pickSample(pool: RivalSample[] | undefined): RivalSample | null {
    return pool && pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
  async function fetchSamplesFor(gameIds: string[]): Promise<Record<string, RivalSample[]>> {
    const ids = gameIds.slice(0, 20);
    if (!ids.length) return {};
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 3000);
    try {
      const r = await fetch(`/api/verified-match/rival-samples?games=${encodeURIComponent(ids.join(","))}&platform=${platform}`, { cache: "no-store", signal: abort.signal });
      const d = r.ok ? ((await r.json()) as { samples?: Record<string, RivalSample[]> }) : null;
      return d?.samples && typeof d.samples === "object" ? d.samples : {};
    } catch {
      return {};
    } finally {
      clearTimeout(timer);
    }
  }

  async function startGroupComp(config: GroupConfig) {
    if (!group || matchStartLockRef.current) return;
    // v199: offline groups play against invented rivals and never move money, not even the fictitious balance.
    if (offline) config = { ...config, entryMinor: 0 };
    if (config.entryMinor / 100 > balance) return;
    if (!offline && persistentTraining !== false) { setMatchStartError(t("home.groupsUnavailable")); return; }
    setMatchStartError("");
    matchStartLockRef.current = true;
    const samples = await fetchRivalSamples(config);
    matchStartLockRef.current = false;
    setGroupSamples(samples);
    const players = group.members.map((m) => ({ id: m.isYou ? GROUP_YOU : m.id, name: m.name, avatar: m.avatar, simulated: !m.isYou }));
    const comp = playSimulatedMembers(createGroupCompetition(`${group.code}-${Date.now().toString(36)}`, config, players), GROUP_YOU, { ...groupLook, samples });
    const entry = config.entryMinor / 100;
    if (entry > 0) {
      setBalance((value) => Number((value - entry).toFixed(2)));
      const key = (config.format === "single" ? "move.groupQuick" : config.format === "tournament" ? "move.groupTournament" : "move.groupLeague") as MessageKey;
      setMovements((items) => [{ label: t(key, { group: group.name }), amount: -entry, key, vars: { group: group.name } }, ...items].slice(0, 20));
    }
    setGroupComp(comp);
    playGroupMatch(comp);
  }

  /** Opens the player's next match of the group competition (target: the best simulated score in that match). */
  function playGroupMatch(comp: GroupCompetition | null = groupComp) {
    if (!group || !comp || matchStartLockRef.current) return;
    const index = nextGroupMatch(comp, GROUP_YOU), m = comp.matches[index];
    const game = m && GAMES.find((g) => g.id === m.gameId); // listed games only: a hidden one (Roulette) is not opened
    if (!m || !game) { navigate("group"); return; }
    const rivals = m.players.filter((id) => id !== GROUP_YOU).map((id) => m.scores[id]).filter((v): v is number => v !== undefined);
    const lower = lowerWinsIn(comp, m.gameId);
    matchStartLockRef.current = true;
    soloMatchRef.current = true;
    setNextPairing("solo");
    setGroupMatch(index);
    setStartingGameId(game.id);
    countPlay(game.id);
    setSelectedGame(game);
    setSelectedStake(0);
    setSelectedMode("create");
    setGhostEnabled(false);
    setMatchScope("group");
    setLeagueMatch(null);
    setLeagueOutcome(null);
    // v217 relays: the target is what puts the group ahead of the rival group's total so far.
    const relay = comp.config.format === "relay-groups" ? relayTotals(comp, m) : null;
    const best = relay ? Math.max(0, relay.away - relay.home) : rivals.length ? (lower ? Math.min(...rivals) : Math.max(...rivals)) : game.rivalScore;
    setMatchTargetScore(best);
    const tiedTimes = m.players.filter((id) => id !== GROUP_YOU && m.scores[id] === best).map((id) => m.times?.[id]).filter((v): v is number => typeof v === "number");
    setMatchTargetTime(!relay && comp.config.tieBreak === "time-v1" && tiedTimes.length ? Math.min(...tiedTimes) : null);
    setShowWinAnimation(false);
    setExitConfirmOpen(false);
    void loadGameAssets(game, [portraitCrop(avatarSrc, "")]).then(() => {
      setResult(null);
      setAttemptSummary(null);
      setActiveGame(false);
      setGameKey((key) => key + 1);
      setCountdown(3);
      gameTone("countdown");
      haptic(12);
      navigate("game");
    });
  }

  function editProfile() {
    editingFromProfileRef.current = true; // v224: CONTINUAR goes back to the avatar tab, not to the games
    setAvatarEditorOpen(true);
    setAvatarError("");
    navigate("avatar-setup");
  }

  /** Settings › Reset statistics: keeps name, avatar and balance. */
  function resetStats() {
    setNetEarnings(0);
    setNextTurn("create");
    setEarnings([{ label: "Inicio", value: 0 }]);
    setWins(0);
    setLosses(0);
    setStreak(0);
    setLeagues({});
    setBestScores({});
    setPlayCounts({});
    setConfirmAction(null);
    setNotice(t("settings.resetStatsDone"));
  }

  /** Settings › Delete all my local data: profile, wallet, history, group, settings and language. */
  function deleteAllLocalData() {
    safeStorage
      .keys()
      // v186: also "gg." keys (the studio form draft keeps a studio name and contact e-mail).
      .filter((key) => key.startsWith("skill-arena-") || key.startsWith("galactic-") || key === SETTINGS_STORAGE_KEY || key === LOCALE_STORAGE_KEY || key.startsWith("ga-") || key.startsWith("gg."))
      .forEach((key) => safeStorage.removeItem(key));
    resetSettings();
    void setLocale(matchLocale(typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language]), false);
    setConfirmAction(null);
    logoutDemo();
  }

  // v196: with a server account, ask once whether the player agreed to measurement; events flow only after "yes".
  const accountId = typeof serverAccount === "object" && serverAccount ? serverAccount.id : null;
  useEffect(() => {
    if (!accountId) { setMeasurement(null); setAnalyticsEnabled(false); return; }
    let live = true;
    fetch("/api/consent", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { consent?: { granted: boolean } } | null) => {
      if (!live || !d?.consent) return;
      setMeasurement(d.consent.granted);
      setAnalyticsEnabled(d.consent.granted);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [accountId]);
  async function changeMeasurement(next: boolean) {
    const before = measurement;
    setMeasurement(next);
    setAnalyticsEnabled(false);
    try {
      const r = await fetch("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ granted: next, version: "analytics-v1" }) });
      const d = (await r.json()) as { consent?: { granted: boolean } };
      if (!r.ok || !d.consent) throw new Error("consent");
      setMeasurement(d.consent.granted);
      setAnalyticsEnabled(d.consent.granted);
    } catch {
      setMeasurement(before);
      setAnalyticsEnabled(Boolean(before));
    }
  }
  // Screens and games opened (catalogue events; nothing is sent unless the player agreed).
  useEffect(() => {
    if (screen === "game") return;
    track("screen_view", { screen });
  }, [screen]);
  useEffect(() => {
    if (screen !== "game" || !activeGame) return;
    const opened = Date.now();
    track("game_opened", undefined, selectedGame.id);
    return () => { track("game_left", { ms: Math.min(3_600_000, Date.now() - opened) }, selectedGame.id); flushAnalytics(); };
  }, [screen, activeGame, selectedGame.id]);

  function logoutDemo() {
    void fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    safeStorage.removeItem(STORAGE_KEY);
    safeStorage.removeItem(TUTORIAL_KEY);
    safeStorage.removeItem("skill-arena-v10");
    setOnboarded(false);
    setProvider(null);
    setPlayerName("");
    setAvatarId(0);
    setAvatarSrc(AVATARS[0]);
    setAvatarEditorOpen(false);
    setAvatarError("");
    setBalance(START_BALANCE);
    setNetEarnings(0);
    setNextTurn("create");
    setEarnings([{ label: "Inicio", value: 0 }]);
    setMovements([]);
    setWins(0);
    setLosses(0);
    setStreak(0);
    setGroup(null);
      setGroupComp(null);
    setCountdown(null);
    navigate("welcome", true);
  }

  if (!isLoaded || !authChecked) {
    return (
      <main className="gxBootSplash" role="status" aria-live="polite">
        <span className="gxBootMark">{PRODUCT_NAME}</span>
        <span className="visuallyHidden">{t("common.loading")}</span>
      </main>
    );
  }

  if (screen === "welcome") {
    return (
      <main className="onboarding arenaOnboarding gxStage gxStageWelcome">
        <AtomScene />
        <section className="welcomeCard welcomeCardCompact gxWelcome">
          <div className="welcomeTopBar"><LanguagePicker compact /></div>
          <h1 className="wordmark gxWordmark" aria-label={PRODUCT_NAME}>
            {PRODUCT_NAME.split(" ").map((word) => <span key={word}>{word}</span>)}
          </h1>
          <div className="authStack gxAuth">
            <div className="gxProviderList">
              {visibleProviders("primary").map((p) => (
                <button key={p.id} type="button" className={`gxProvider gxProvider-${p.id}`} aria-describedby={providerNotice?.id === p.id ? "provider-notice" : undefined}
                  onClick={() => chooseProvider(p)}>
                  <ProviderLogo id={p.id} />
                  <span>{t("welcome.continueWith", { provider: p.name })}</span>
                </button>
              ))}
            </div>
            <div className="gxProviderMore">
              <div className="gxProviderIcons">
                {visibleProviders("secondary").map((p) => (
                  <button key={p.id} type="button" className={`gxProviderIcon gxProvider-${p.id}`} aria-label={t("welcome.continueWith", { provider: p.name })}
                    aria-describedby={providerNotice?.id === p.id ? "provider-notice" : undefined}
                    onClick={() => chooseProvider(p)}>
                    <ProviderLogo id={p.id} size={p.id === "x" ? 17 : 20} />
                  </button>
                ))}
              </div>
            </div>
            <p id="provider-notice" className="gxProviderNotice" role="status">{providerNotice ? t("welcome.providerSoon", { provider: providerNotice.name }) : authMessage ? t(authMessage) : ""}</p>
            <button className="authButton guest galacticEntryAction gxLocalEntry" aria-label={t("welcome.loginAria")} onClick={continueWithoutProvider}><span>{t("welcome.login")}</span></button>
          </div>
          <p className="welcomeLegal">
            {t("identity.terms", { terms: "\u0001", privacy: "\u0002" }).split(/(\u0001|\u0002)/).map((part, index) =>
              part === "\u0001" ? <button key={index} type="button" className="inlineLink" onClick={() => setDoc("terms")}>{t("identity.termsLink")}</button>
              : part === "\u0002" ? <button key={index} type="button" className="inlineLink" onClick={() => setDoc("privacy")}>{t("identity.privacyLink")}</button>
              : <span key={index}>{part}</span>)}
          </p>
        </section>
        {doc && <DocSheet doc={doc} onClose={() => setDoc(null)} />}
      </main>
    );
  }

  if (screen === "welcome-back") {
    return (
      <main className="onboarding arenaOnboarding gxStage gxStageWelcome">
        <AtomScene />
        <section className="welcomeCard welcomeCardCompact gxWelcome gxBack">
          <div className="welcomeTopBar"><LanguagePicker compact /></div>
          <h1 className="wordmark gxWordmark" aria-label={PRODUCT_NAME}>
            {PRODUCT_NAME.split(" ").map((word) => <span key={word}>{word}</span>)}
          </h1>
          <div className="gxBackWho">
            <img className="gxBackAvatar" src={avatarSrc} alt="" />
            <p className="gxBackHello">{t("back.hello")}</p>
            <p className="gxBackName">{playerName}</p>
          </div>
          <div className="authStack gxAuth">
            <button type="button" className="authButton galacticEntryAction gxBackEnter" onClick={() => navigate("home", true)}><span>{t("back.enter")}</span></button>
            <button type="button" className="gxBackOther" onClick={logoutDemo}>{t("back.other")}</button>
          </div>
        </section>
      </main>
    );
  }

  if (screen === "avatar-setup") {
    return (
      <main className="onboarding arenaOnboarding gxStage gxStageAvatar">
        <OrbitalScene variant="avatar" />
        <section className={`setupCard avatarSetupCard avatarSetupMinimal galacticAvatarSetup gxAvatarSetup ${avatarMenuOpen ? "avatarMenuIsOpen" : ""}`}>
          <h1 className="galacticSetupBrand gxSetupBrand">{PRODUCT_NAME}</h1>
          <div className="avatarPortraitWrap">
            <div className={`avatarPortrait${portraitReady ? " ready" : " loading"}`}>
              <button
                type="button"
                className="avatarPortraitTrigger"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => setAvatarMenuOpen(true)}
              >
                <img ref={portraitImgRef} src={avatarSrc} alt="" onLoad={() => setPortraitReady(true)} onError={() => setPortraitReady(true)} />
              </button>
            </div>
            <input
              ref={fileInputRef}
              className="hiddenFileInput"
              type="file"
              accept="image/*"
              onChange={(e) => { handleAvatarUpload(e.target.files?.[0]); e.target.value = ""; }}
            />
          </div>
          <div className="gxAvatarActions">
            <button ref={avatarMenuTriggerRef} type="button" className="gxAvatarAction" aria-haspopup="dialog" aria-expanded={avatarMenuOpen} aria-controls="avatar-menu" onClick={() => setAvatarMenuOpen(true)}>
              <UiIcon name="grid" size={20} /><span>{t("identity.chooseAvatar")}</span>
            </button>
            <button type="button" className={`gxAvatarAction ${avatarEditorOpen ? "open" : ""}`} aria-label={t("identity.uploadPhoto")} onClick={() => { setAvatarError(""); fileInputRef.current?.click(); }}>
              <UiIcon name="upload" size={20} /><span>{t("identity.uploadShort")}</span>
            </button>
          </div>

          {avatarMenuOpen && (
            <>
              <div
                id="avatar-menu"
                ref={avatarMenuRef}
                className="avatarMenu gxAvatarSheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="avatar-menu-title"
                onKeyDown={(event) => { if (event.key === "Escape") setAvatarMenuOpen(false); }}
              >
                <header className="gxSheetHead">
                  <h2 id="avatar-menu-title">{t("identity.avatarMenu")}</h2>
                  <button type="button" className="gxIconBtn" aria-label={t("identity.closeAvatars")} onClick={() => setAvatarMenuOpen(false)}><UiIcon name="close" /></button>
                </header>
                <div className="avatarMenuGrid gxAvatarGrid" role="group" aria-label={t("identity.availableAvatars")}>
                  {AVATARS.map((src, index) => {
                    const current = src === avatarSrc;
                    return (
                      <button
                        key={src}
                        type="button"
                        className={current ? "current" : undefined}
                        aria-pressed={current}
                        aria-label={t("identity.avatarN", { n: index + 1 })}
                        onClick={() => { setAvatarId(index); setAvatarSrc(src); setAvatarMenuOpen(false); }}
                      >
                        <img src={avatarTile(src)} alt="" width={512} height={512} decoding="async" style={{ objectPosition: `${AVATAR_TILE_FOCUS[index] ?? 50}% 0` }} />
                        {current && <span className="gxAvatarTileCheck" aria-hidden="true"><UiIcon name="check" size={16} /></span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          <input
            autoComplete="nickname"
            id="avatar-name"
            className="nameInput"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={18}
            placeholder={t("identity.namePlaceholder")}
            aria-label={t("identity.nameAria")}
          />
          {/* v158: nothing while the name is fine; "already taken" for a taken name, the format rule otherwise. */}
          <div className={`nameAvailability ${nameAvailable ? "available" : "unavailable"}`} aria-live="polite">
            {playerName.trim().length === 0 ? "" : !nameAvailable ? (isDemoNameTaken(playerName) ? t("identity.nameTaken") : t("identity.nameUnavailable"))
              : serverNameTaken && serverNameTaken === playerName.trim().replace(/\s+/g, " ") ? t("identity.nameTaken") : ""}
          </div>

          {avatarError && <div className="avatarError" role="alert">{avatarError}</div>}

          <button className="mainAction" onClick={() => void completeAvatar()} disabled={!nameAvailable || accountBusy}>{t("common.continue")}</button>

          {cropSource && (
            <div className="avatarCropOverlay" role="dialog" aria-modal="true" aria-label={t("identity.cropAria")}>
              <div className="avatarCropCard">
                <div className="cropTitle">
                  <strong>{t("identity.cropTitle")}</strong>
                </div>
                <div
                  className="avatarCropViewport"
                  onPointerDown={(event) => {
                    cropDragRef.current = {
                      x: event.clientX,
                      y: event.clientY,
                      ox: cropOffset.x,
                      oy: cropOffset.y,
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => moveCrop(event.clientX, event.clientY)}
                  onPointerUp={(event) => {
                    cropDragRef.current = null;
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                      event.currentTarget.releasePointerCapture(event.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    cropDragRef.current = null;
                  }}
                >
                  <canvas ref={cropCanvasRef} width={240} height={240} />
                  <div className="cropCircleGuide" />
                </div>
                <label className="cropZoom">
                  <span>{t("identity.zoom")}</span>
                  <input
                    type="range"
                    min="1"
                    max="2.4"
                    step="0.05"
                    value={cropZoom}
                    onChange={(event) => setCropZoom(Number(event.target.value))}
                  />
                </label>
                <div className="cropActions">
                  <button type="button" onClick={() => setCropSource(null)}>{t("common.cancel").toUpperCase()}</button>
                  <button type="button" className="primary" onClick={() => void applyAvatarCrop()}>{t("identity.usePhoto")}</button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    );
  }

  // Rival line for the result screen: league rival, online opponent, group target or the result to beat.
  const rivalResult: RivalResult | null = (() => {
    if (!result) return null;
    const sm = result.serverMatch;
    if (sm) {
      if (sm.status === "waiting") return { name: t("result.rivalOnline"), score: null, status: "pending" };
      return { name: t("result.rivalOnline"), score: sm.opponentScore ?? null, status: sm.opponentScore === undefined ? "none" : "final" };
    }
    if (leagueOutcome) return { name: leagueOutcome.rival.name, avatar: leagueOutcome.rival.avatar, score: leagueOutcome.rival.target, status: "final" };
    if (selectedStake > 0 && matchScope === "duel" && selectedMode === "create") return { name: selectedGame.rivalName, avatar: selectedGame.rivalAvatar, score: null, status: "pending" };
    if (matchTargetScore < 1_000_000_000 && (matchScope === "group" || selectedMode === "existing" || selectedMode === "waiting")) {
      return { name: matchScope === "group" ? t("result.groupTarget") : selectedGame.rivalName, avatar: matchScope === "group" ? undefined : selectedGame.rivalAvatar, score: matchTargetScore, status: "final" };
    }
    return null;
  })();

  return (
    <main className={`appShell ${shellStyles.shell}`}>
      {screen !== "game" && <OrbitalScene variant="catalog" />}
      {screen !== "game" && (
        <header className="appHeader">
          <button className="logoButton" onClick={goToTabStart}><span>{PRODUCT_NAME}</span></button>
          <div className="appHeaderActions">
            <SoundMenu variant="header" musicOn={musicOn} onToggleSound={toggleSound} />
            <button className={`netToggle gxIconBtn gxHeadBtn ${offline ? "off" : "on"}`} type="button" aria-pressed={!offline}
              aria-label={t(offline ? "net.offlineSwitch" : "net.onlineSwitch")} title={t(offline ? "net.offline" : "net.online")}
              onClick={() => { updateSettings({ online: offline }); setModeFlash(offline ? "online" : "offline"); haptic(8); }}>
              <UiIcon name="network" /><i className="gxLed" aria-hidden="true" />
            </button>
            <button className="balanceChip gxHeadBtn" aria-label={t("shell.fictitiousBalance", { amount: euro(balance) })} aria-haspopup="dialog" aria-expanded={walletOpen} onClick={() => setWalletOpen((v) => !v)}><UiIcon name="coins" size={17} className="gxBalanceCoin" /><b>{euro(balance)}</b></button>
            <button className="settingsGear gxIconBtn gxHeadBtn" type="button" aria-label={t("common.settings")} onClick={() => navigate("settings")}>
              <UiIcon name="gear" />
            </button>
          </div>
        </header>
      )}
      {screen !== "game" && <NoticeToast notices={notices} onAct={() => navigate("group")} />}
      {screen !== "game" && walletOpen && (
        <WalletPanel balance={balance} format={euro} onMove={moveMoney} onClose={() => setWalletOpen(false)}
          movements={movements.slice(0, 3).map((movement) => ({ label: movementLabel(movement), amount: movement.amount }))} />
      )}

      <div className={`appBody ${screen === "game" ? "gameBody" : ""}`}>
        {screen === "home" && (
          <section className="catalogScreen playCatalogSimple homePlayMerged">
            <h1 className="visuallyHidden">{t("home.title")}</h1>
            <div className="homePlayHeading gxHomeBar">
              <button type="button" className="gxStudioTab gxHomeBtn gxHomeBtnMoney" onClick={openStudio}><UiIcon name="coins" size={19} className="gxStudioCoin" /><span className="gxBtnLabel">{t("studio.title")}</span></button>
            </div>


            {matchStartError && <p role="status">{matchStartError}</p>}
            {studioWelcome && <StudioWelcome onClose={closeStudio} onSend={() => { setStudioWelcome(false); setProposing(true); }} />}
            {proposing && <GameProposal onClose={closeStudio} />}
            <CatalogBrowser offline={offline} pendingGames={pendingGames} serverOnly={serverMode === true} modes={serverMode ? liveModes : undefined} stake={selectedStake as Stake} balance={balance} nextTurn={nextTurn} startingGameId={startingGameId} ghostEnabled={ghostEnabled} onToggleGhost={()=>setGhostEnabled(value=>!value)} onPlay={(g) => void startMatch(g)} leagues={serverMode ? undefined : leagues} favorites={favoriteGames} />
          </section>
        )}

        {screen === "group" && matchStartError && <p role="status">{matchStartError}</p>}
        {screen === "group" && !offline && typeof serverAccount === "object" && serverAccount && (
          <ServerGroups key={`groups-${tabStart}`} accountId={serverAccount.id} playerName={playerName} avatarSrc={avatarSrc} balance={balance} onBalanceChanged={() => void loadServerAccount(false, playerName)} />
        )}
        {screen === "group" && (offline || !(typeof serverAccount === "object" && serverAccount)) && (
          <GroupHub key={`hub-${tabStart}`}
            joinError={groupJoinError}
            group={group}
            balance={balance}
            playerName={playerName}
            avatarSrc={avatarSrc}
            initialJoinCode={pendingJoinCode}
            onCreateGroup={createClosedGroup}
            onJoinGroup={joinClosedGroup}
            competition={groupComp}
            onCreateCompetition={startGroupComp}
            onPlay={() => playGroupMatch()}
            onVote={voteGroup}
            onUpdateGroup={updateClosedGroup}
            onClearCompetition={() => { cancelRivalSearch(); setGroupComp(null); }}
            onDeleteGroup={deleteClosedGroup}
            offline={offline}
            onAddRival={addInventedRival}
            onRemoveRival={removeInventedRival}
            onFindRival={findRivalGroup}
            onCancelRival={cancelRivalSearch}
            searchingRival={rivalSearch}
          />
        )}

        {screen === "game" && (
          <section className="gameScreen" dir="ltr">
            <div className="mobileGameHeader">
              <GameActionButton
                className="mobileGameBack gxIconBtn"
                onActivate={requestExitGame}
                aria-label={t("common.back")}
              >
                <UiIcon name="back" mirrorRtl />
              </GameActionButton>
              <div>
                <strong>{gameName(selectedGame)}</strong>
                <small>
                  {matchScope === "group" && groupComp
                    ? t(groupComp.config.format === "tournament" ? "group.roundN" : "group.matchdayN", { n: groupComp.matches.reduce((r, m) => Math.max(r, m.round), 1) })
                    : selectedStake === 0
                      ? t("game.training")
                      : t("game.duel", { n: selectedStake })}
                </small>
              </div>
              <div className="gameHeaderActions">
                <SoundMenu variant="game" musicOn={musicOn} onToggleSound={toggleSound} />
                {!serverMode && selectedMode === "existing" && matchScope === "duel" && (
                  <button
                    className={`ghostToggle gxIconBtn ${ghostEnabled ? "active" : ""}`}
                    onClick={() => setGhostEnabled((value) => !value)}
                    aria-pressed={ghostEnabled}
                    aria-label={t("catalog.ghost")}
                  >
                    <UiIcon name="ghost" />
                  </button>
                )}
              </div>
            </div>

            <div className="gameArenaWrap">
              <GameLoader
                game={selectedGame}
                active={activeGame}
                stake={selectedStake}
                ghostEnabled={!serverMode && selectedMode === "existing" && ghostEnabled}
                instanceKey={gameKey}
                targetScore={matchTargetScore}
                stopOnTarget={
                  !serverMode && matchScope === "duel" &&
                  (selectedMode === "existing" ||
                    selectedMode === "waiting")
                }
                onFinish={finishMatch}
              />
              {countdown !== null && (
                <div
                  className={`countdownOverlay gxIntro ${countdown === 0 ? "go" : ""}`}
                  role="status"
                  aria-live="polite"
                  style={{ ["--accent" as string]: gameAccent(selectedGame) }}
                >
                  {leagueMatch && leagueMatch.gameId === selectedGame.id && (() => {
                    // v164: the rival large — the portrait in a big ring of its league colour, the name under it, the
                    // score to beat lower down (the scoreboard's number design) and, below, who made the game.
                    const chips = leagueMatch.rival.balanceGoal, ms = !chips && lowerScoreWins(selectedGame);
                    const n = chips ? leagueMatch.rival.target / 100 : leagueMatch.rival.target;
                    const value = ms ? `${formatNumber(n)} ms` : formatNumber(n);
                    const unit = chips ? t("hud.chips") : ms ? t("hud.reaction") : selectedGame.resultMetric === "orbs-eliminated" ? t("hud.bubbles") : t("hud.points");
                    const who = t("league.rivalOf", { tier: t(`league.tier${leagueMatch.tier}` as MessageKey) });
                    return (
                      <div className="gxRivalCard" role="group" aria-label={`${who}: ${leagueMatch.rival.name}, ${value} ${unit}`} style={{ ["--tier" as string]: LEAGUE_COLORS[leagueMatch.tier] }}>
                        <img className="gxRivalPhoto" src={portraitCrop(leagueMatch.rival.avatar, "")} alt="" width={136} height={136} />
                        <strong className="gxRivalName">{leagueMatch.rival.name}</strong>
                        <div className="gxRivalScore"><small>{unit}</small><b>{value}</b></div>
                        <div className="gxRivalCreator"><small>{t("intro.createdBy")}</small><b>{selectedGame.creator ?? GAME_CREATOR_DEFAULT}</b></div>
                      </div>
                    );
                  })()}
                  <div className="gxIntroCount" key={countdown}>
                    <svg viewBox="0 0 120 120" aria-hidden="true">
                      <circle className="track" cx="60" cy="60" r="52" />
                      <circle className="arc" cx="60" cy="60" r="52" pathLength={100} />
                    </svg>
                    <b aria-label={countdown > 0 ? t("game.startsIn", { n: countdown }) : t("game.goAria")}>{countdown > 0 ? countdown : t("game.go")}</b>
                  </div>
                </div>
              )}
            </div>

            {exitConfirmOpen && (
              <div className="gameExitOverlay" role="dialog" aria-modal="true" aria-label={t("game.exitTitle")} dir="auto">
                <div className="gameExitCard">
                  <strong>{t("game.exitTitle")}</strong>
                  <p>
                    {activeGame
                      ? t("game.exitLost")
                      : t("game.exitCancel")}
                  </p>
                  <div>
                    <button type="button" onClick={() => setExitConfirmOpen(false)}>{t("game.keepPlaying")}</button>
                    <button type="button" className="danger" onClick={leaveGameNow}>{t("game.exit")}</button>
                  </div>
                </div>
              </div>
            )}

            {result && (
              <div className="resultPanel premiumResult neutralResult"
                onPointerDownCapture={() => { resultPointerReadyRef.current = resultActionsReady; }}
                onPointerCancelCapture={() => { resultPointerReadyRef.current = false; }}
                onClickCapture={event => {
                  // A held game gesture must not click through to a newly shown
                  // result action. Keyboard/assistive clicks (detail 0) still work.
                  if (event.detail !== 0 && (!resultActionsReady || !resultPointerReadyRef.current)) {
                    event.preventDefault();
                    event.stopPropagation();
                  }
                  resultPointerReadyRef.current = false;
                }}
              >
                {rivalResult && (
                  <RivalScoreboard you={result.forfeited || result.verified === false ? 0 : (attemptSummary ?? result).score} youAvatar={avatarSrc} youName={playerName || t("result.you")}
                    rival={rivalResult} won={result.won} tie={result.serverMatch?.reason === "exact-tie"} metric={selectedGame.resultMetric} />
                )}
                {result.forfeited ? <GameResultSummary result={result} gameName={gameName(selectedGame)} resultMetric={selectedGame.resultMetric} /> : result.verified === false ? (
                  <>
                    <div className="resultIcon">⚠</div>
                    <b>{t("game.unverifiedTitle")}</b>
                    <p className="resultNote">{t("game.unverifiedBody")}</p>
                  </>
                ) : (
                  <>
                    <GameResultSummary result={attemptSummary ?? result} gameName={gameName(selectedGame)} resultMetric={selectedGame.resultMetric} waitingForRival={result.serverMatch ? result.serverMatch.status === "waiting" : selectedStake > 0 && matchScope === "duel" && selectedMode === "create"} />
                    {leagueOutcome && <LeagueResult outcome={leagueOutcome} />}
                  </>
                )}
                <fieldset className="resultActions" disabled={!resultActionsReady} aria-label={t("game.resultActions")}>
                  {matchScope === "group" && groupComp ? (
                    <>
                      {!groupComp.finished && nextGroupMatch(groupComp, GROUP_YOU) >= 0 && (
                        <button className="rematchAction" onClick={() => playGroupMatch()}>
                          {groupComp.config.format === "tournament" ? t("game.nextRound") : t("game.nextMatchday")}
                        </button>
                      )}
                      <button className="mainAction" onClick={() => navigate("group")}>
                        {t("game.backToGroup")}
                      </button>
                    </>
                  ) : (
                    <>
                      <GameActionButton className="rematchAction" onActivate={source => {
                        if (resultActionsReady && (source === "click" || resultPointerReadyRef.current)) void startMatch();
                      }}>
                        {t("game.again")}
                      </GameActionButton>
                      <GameActionButton className="mainAction" onActivate={source => {
                        if (resultActionsReady && (source === "click" || resultPointerReadyRef.current)) navigate("home");
                      }}>
                        {t("game.change")}
                      </GameActionButton>
                    </>
                  )}
                </fieldset>
              </div>
            )}
          </section>
        )}

        {screen === "profile" && (
          <section className={`simpleScreen avatarScreen ${shellStyles.accountView}`} aria-label={t("profile.aria")}>
            <h1 className="visuallyHidden">{t("profile.title")}</h1>
            <nav className="avatarSections" aria-label={t("profile.sections")}>
              <button type="button" aria-pressed={avatarSection === "profile"} onClick={() => setAvatarSection("profile")}>{t("profile.tabProfile")}</button>
              <button type="button" aria-pressed={avatarSection === "ranking"} onClick={() => setAvatarSection("ranking")}>{t("profile.tabRanking")}</button>
              {noticesOn && (
                <button type="button" aria-pressed={avatarSection === "notices"} onClick={() => setAvatarSection("notices")}
                  aria-label={notices.unread ? t("notice.bellUnread", { n: notices.unread }) : undefined}>
                  {t("notice.title")}{notices.unread > 0 && <i className="gxNoticeDot" aria-hidden="true">{notices.unread > 9 ? "9+" : notices.unread}</i>}
                </button>
              )}
            </nav>
            {avatarSection === "notices" && noticesOn ? <NoticeInboxView notices={notices} onAct={() => navigate("group")} /> : avatarSection === "ranking" ? <RankingHub platform={platform} /> : <>
            {/* v178: the profile card itself edits the name and avatar (the separate rows are gone). */}
            <button type="button" className="profileStrip" onClick={editProfile} aria-label={`${playerName} · ${t("profile.editProfile")}`}><span className="profileAvatar"><img src={smallAvatar(avatarSrc)} alt="" /></span><div><span className="profileNameRow"><strong>{playerName}</strong><span className="profileEdit" aria-hidden="true"><UiIcon name="pencil" size={10} /></span></span><span className="profileNet">{t("profile.netLabel")} <b className={netEarnings < 0 ? "negative" : ""} dir="ltr">{netEarnings > 0 ? "+" : ""}{euro(netEarnings)}</b></span></div></button>

            <div className="chartPanel">
              <div className="chartHead"><span>{t("profile.netProfit")}</span><strong dir="ltr">{netEarnings > 0 ? "+" : ""}{euro(netEarnings)}</strong></div>
              <svg className="earningsChart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={t("profile.chartAria")}>
                <line x1="0" y1="50" x2="100" y2="50" className="zeroLine" />
                <polyline points={chartPoints} className="profitLine" />
              </svg>
              <div className="chartAxis" dir="ltr"><span>{t("profile.chartStart")}</span><span>{t("profile.chartNow")}</span></div>
            </div>

            <div className="profileStats" aria-label={t("profile.stats")}>
              <div><b>{matchesPlayed}</b><span>{t("profile.played")}</span></div>
              <div><b>{wins}</b><span>{t("profile.wins")}</span></div>
              <div><b>{winRate}%</b><span>{t("profile.winRate")}</span></div>
              <div><b>{streak}</b><span>{t("profile.streak")}</span></div>
            </div>

            <PlayerProgress leagues={leagues} bestScores={bestScores} playCounts={playCounts} onPlay={(g) => void startMatch(g)} />

            {persistentTraining && <RecentAttempts />}
            <MyGroupTables tables={groupTables} onOpen={() => navigate("group")} />
            </>}
          </section>
        )}

        {(screen === "settings" || screen === "legal") && (
          <SettingsScreen
            soundOn={musicOn}
            onToggleSound={toggleSound}
            onEditProfile={editProfile}
            onResetStats={() => setConfirmAction("reset")}
            onDeleteData={() => setConfirmAction("delete")}
            onLogout={logoutDemo}
            measurement={measurement}
            onMeasurement={changeMeasurement}
            onOpenDoc={setDoc}
            onBack={() => navigate("profile")}
          />
        )}
      </div>

      {screen !== "game" && screen !== "legal" && screen !== "settings" && (
        <nav className="bottomNav bottomNavThree gxTabBar" aria-label={t("nav.main")}>
          <button className={screen === "home" ? "active" : ""} aria-current={screen === "home" ? "page" : undefined} onClick={() => (screen === "home" ? goToTabStart() : navigate("home"))}>
            <span className="gxTabGlyph"><UiIcon name="games" size={24} /></span><em className="gxTabLabel">{t("nav.games")}</em>
          </button>
          <button className={screen === "group" ? "active" : ""} aria-current={screen === "group" ? "page" : undefined} onClick={() => (screen === "group" ? goToTabStart() : navigate("group"))}>
            <span className="gxTabGlyph"><UiIcon name="group" size={24} /></span><em className="gxTabLabel">{t("nav.group")}</em>
          </button>
          <button className={screen === "profile" ? "active" : ""} aria-current={screen === "profile" ? "page" : undefined} onClick={() => (screen === "profile" ? goToTabStart() : navigate("profile"))}>
            <span className="gxTabGlyph gxTabAvatar"><img src={smallAvatar(avatarSrc)} alt="" />{notices.unread > 0 && <i className="gxNoticeDot gxNoticeDotTab" aria-label={t("notice.bellUnread", { n: notices.unread })}>{notices.unread > 9 ? "9+" : notices.unread}</i>}</span><em className="gxTabLabel navName">{playerName || t("nav.avatar")}</em>
          </button>
        </nav>
      )}
      {doc && <DocSheet doc={doc} onClose={() => setDoc(null)} />}
      {confirmAction === "reset" && (
        <ConfirmDialog title={t("settings.resetStatsTitle")} body={t("settings.resetStatsBody")} onConfirm={resetStats} onCancel={() => setConfirmAction(null)} />
      )}
      {confirmAction === "delete" && (
        <ConfirmDialog danger title={t("settings.deleteDataTitle")} body={t("settings.deleteDataBody")} confirmLabel={t("settings.deleteDataConfirm")} onConfirm={deleteAllLocalData} onCancel={() => setConfirmAction(null)} />
      )}
      {reminderDue && !activeGame && countdown === null && (
        <ConfirmDialog
          title={t("game.reminderTitle", { n: settings.reminderMinutes })}
          body={t("game.reminderBody")}
          confirmLabel={t("game.reminderContinue")}
          onConfirm={() => { reminderAnchorRef.current = Date.now(); setReminderDue(false); }}
          onCancel={() => { reminderAnchorRef.current = Date.now(); setReminderDue(false); if (screen === "game") leaveGameNow(); }}
        />
      )}
      {notice && <div className="appToast" role="status">{notice}</div>}
      {modeFlash && <div key={modeFlash} className="modeFlash" data-mode={modeFlash} role="status">{t(modeFlash === "online" ? "net.modeOnline" : "net.modeOffline")}</div>}
    </main>
  );
}
