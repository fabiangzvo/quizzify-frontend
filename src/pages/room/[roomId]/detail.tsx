import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import moment from "moment";
import "moment/locale/es";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  Button,
  Chip,
  Input,
  Select,
  SelectItem,
  Spinner,
  Switch,
  Tab,
  Tabs,
} from "@heroui/react";
import {
  LuArrowLeft,
  LuBell,
  LuCheck,
  LuChevronRight,
  LuCopy,
  LuDownload,
  LuExternalLink,
  LuLink2,
  LuSearch,
  LuShare2,
  LuTrash2,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import Sidebar from "@components/sidebar";
import ThemeButton from "@components/themeButton";
import { deleteRoom, getRoomById, updateRoom } from "@api/room";
import { RoomParticipant, RoomPayload } from "@/types/Room";
import { AuthContext } from "@context/AuthContext";
import { UserContext } from "@context/UserContext";
import { getRoomStatusMeta } from "@/shared/roomStatus";

moment.locale("es");

function getParticipantName(p: {
  name?: string;
  participantName?: string;
  user?: string | { _id?: string; fullName?: string } | null;
}): string {
  const fromUser = typeof p.user === "object" && p.user ? p.user.fullName : undefined;
  return (p.name ?? p.participantName ?? fromUser ?? "Participante").trim() || "Participante";
}

function getAttemptsCount(attempts?: number | unknown[]): number {
  if (Array.isArray(attempts)) return attempts.length;
  if (typeof attempts === "number") return attempts;
  return 1;
}

function getParticipantStats(p: RoomParticipant): {
  score: number | null;
  accuracy: number | null;
  lastAttemptAt: string | undefined;
} {
  const attemptsList = Array.isArray(p.attempts) ? p.attempts : [];

  let score: number | null = p.score ?? p.rating ?? null;
  if (score === null && attemptsList.length > 0) {
    const ratings = attemptsList
      .map((a) => a.rating)
      .filter((r): r is number => typeof r === "number");
    if (ratings.length > 0) {
      score = Math.max(...ratings);
    }
  }

  let accuracy: number | null = p.accuracy ?? null;
  if (accuracy === null && attemptsList.length > 0) {
    const accs = attemptsList
      .map((a) => {
        const totalQ = Array.isArray(a.answers) ? a.answers.length : 0;
        if (totalQ > 0 && typeof a.correctAnswers === "number") {
          return (a.correctAnswers / totalQ) * 100;
        }
        return null;
      })
      .filter((v): v is number => v !== null);
    if (accs.length > 0) {
      accuracy = accs.reduce((sum, v) => sum + v, 0) / accs.length;
    }
  }

  const lastAttemptAt =
    p.lastAttemptAt ??
    p.presentedAt ??
    attemptsList.find((a) => Boolean(a.presentedAt))?.presentedAt;

  return { score, accuracy, lastAttemptAt };
}

function getInitials(name?: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getValidityStatus(startIso: string, endIso: string) {
  const now = moment();
  const start = moment(startIso);
  const end = moment(endIso);

  if (!start.isValid() || !end.isValid()) {
    return { label: "—", progress: 0 };
  }

  if (now.isBefore(start)) {
    const days = start.diff(now, "days");
    const label =
      days > 0
        ? `Inicia en ${days} ${days === 1 ? "día" : "días"}`
        : `Inicia ${start.fromNow()}`;
    return { label, progress: 0 };
  }

  if (now.isAfter(end)) {
    return { label: "Finalizada", progress: 100 };
  }

  const totalMs = Math.max(1, end.diff(start));
  const elapsedMs = Math.max(0, now.diff(start));
  const progress = Math.min(100, Math.round((elapsedMs / totalMs) * 100));

  const daysLeft = end.diff(now, "days");
  const hoursLeft = end.diff(now, "hours");
  const label =
    daysLeft >= 1
      ? `Cierra en ${daysLeft} ${daysLeft === 1 ? "día" : "días"}`
      : hoursLeft >= 1
        ? `Cierra en ${hoursLeft} ${hoursLeft === 1 ? "hora" : "horas"}`
        : "Cierra pronto";

  return { label, progress };
}

export default function RoomDetailPage() {
  const router = useRouter();
  const roomId =
    typeof router.query.roomId === "string" ? router.query.roomId : "";

  const queryClient = useQueryClient();
  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  const [activeTab, setActiveTab] = useState<string>("resumen");
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const [participantSearch, setParticipantSearch] = useState("");

  /* ── Config form state ── */
  const [cfgIsActive, setCfgIsActive] = useState(true);
  const [cfgAllowGuest, setCfgAllowGuest] = useState(false);
  const [cfgMaxAttempts, setCfgMaxAttempts] = useState<string>("unlimited");
  const [cfgTitle, setCfgTitle] = useState("");
  const [cfgStartDate, setCfgStartDate] = useState("");
  const [cfgEndDate, setCfgEndDate] = useState("");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDates, setIsEditingDates] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  /* ── Auth guard ── */
  useEffect(() => {
    refreshAuthContext();
    const hasToken = !!window.localStorage.getItem("token");
    if (!hasToken) {
      router.push("/auth/signIn");
    }
  }, [router, refreshAuthContext]);

  const {
    data: room,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["room", roomId],
    queryFn: () => getRoomById(roomId),
    enabled: Boolean(isAuthenticated && roomId),
  });

  /* ── Sync config form with fetched room ── */
  useEffect(() => {
    if (!room) return;
    setCfgIsActive(room.isActive ?? true);
    setCfgAllowGuest(room.allowGuest ?? false);
    setCfgMaxAttempts(
      room.maxAttempts != null ? String(room.maxAttempts) : "unlimited",
    );
    setCfgTitle(room.title ?? "");
    setCfgStartDate(
      room.startDate ? moment(room.startDate).format("YYYY-MM-DDTHH:mm") : "",
    );
    setCfgEndDate(
      room.endDate ? moment(room.endDate).format("YYYY-MM-DDTHH:mm") : "",
    );
    setIsEditingTitle(false);
    setIsEditingDates(false);
    setConfigFeedback(null);
  }, [room]);

  const firstName = user?.fullName?.split(" ")[0] ?? "usuario";

  const testId = room
    ? typeof room.test === "string"
      ? room.test
      : room.test?._id
    : undefined;
  const testTitle = room
    ? typeof room.test === "string"
      ? "Cuestionario"
      : (room.test?.title ?? "Cuestionario")
    : "Cuestionario";

  const participants = useMemo(
    () => room?.participants ?? [],
    [room?.participants],
  );

  const filteredParticipants = useMemo(() => {
    const query = participantSearch.trim().toLowerCase();
    if (!query) return participants;
    return participants.filter((p) =>
      getParticipantName(p).toLowerCase().includes(query),
    );
  }, [participants, participantSearch]);

  const participantsCount = room?.totalParticipants ?? participants.length;

  const totalAttempts = useMemo(() => {
    if (room?.totalAttempts != null) return room.totalAttempts;
    if (participants.length === 0) return null;
    return participants.reduce(
      (sum, p) => sum + getAttemptsCount(p.attempts),
      0,
    );
  }, [room?.totalAttempts, participants]);

  const avgAccuracy = useMemo(() => {
    if (room?.avgAccuracy != null) return Math.round(room.avgAccuracy);
    const accs = participants
      .map((p) => getParticipantStats(p).accuracy)
      .filter((v): v is number => v !== null);
    if (accs.length === 0) return null;
    const sum = accs.reduce((acc, v) => acc + v, 0);
    return Math.round(sum / accs.length);
  }, [room?.avgAccuracy, participants]);

  const bestScore = useMemo(() => {
    if (room?.bestScore != null) return room.bestScore;
    const scores = participants
      .map((p) => getParticipantStats(p).score)
      .filter((v): v is number => v !== null);
    if (scores.length === 0) return null;
    return Math.max(...scores);
  }, [room?.bestScore, participants]);

  const shareUrl = useMemo(() => {
    if (!room?.code) return "";
    if (typeof window === "undefined") return `quizzify.app/room/${room.code}`;
    return `${window.location.origin}/room/${room.code}`;
  }, [room?.code]);

  const handleCopy = useCallback(
    async (text: string, type: "code" | "link") => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 1800);
      } catch {
        /* empty */
      }
    },
    [],
  );

  const handleSaveConfig = async () => {
    if (!room || !testId) return;
    setConfigFeedback(null);

    const start = new Date(cfgStartDate);
    const end = new Date(cfgEndDate);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      setConfigFeedback({
        type: "error",
        text: "La fecha de cierre debe ser posterior a la de inicio.",
      });
      return;
    }

    const payload: RoomPayload = {
      test: testId,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      isActive: cfgIsActive,
      allowGuest: cfgAllowGuest,
      maxAttempts:
        cfgMaxAttempts === "unlimited" ? null : Number(cfgMaxAttempts),
    };
    if (cfgTitle.trim()) {
      payload.title = cfgTitle.trim();
    }

    setIsSaving(true);
    try {
      const response = await updateRoom(room._id, payload);
      if (response?.status === 200) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["room", room._id] }),
          queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        ]);
        setIsEditingTitle(false);
        setIsEditingDates(false);
        setConfigFeedback({
          type: "success",
          text: "Cambios guardados correctamente.",
        });
      } else {
        setConfigFeedback({
          type: "error",
          text: "No se pudieron guardar los cambios.",
        });
      }
    } catch {
      setConfigFeedback({
        type: "error",
        text: "Ocurrió un error al guardar los cambios.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!room) return;
    setIsDeleting(true);
    try {
      const response = await deleteRoom(room._id);
      if (response?.status === 200) {
        await queryClient.invalidateQueries({ queryKey: ["rooms"] });
        router.push("/room");
      }
    } catch {
      setConfigFeedback({
        type: "error",
        text: "No se pudo eliminar la sala.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredParticipants.length === 0 || !room) return;
    const headers = ["Participante", "Tipo", "Intentos", "Puntaje", "Precisión"];
    const rows = filteredParticipants.map((p) => {
      const pName = getParticipantName(p);
      const isGuest = p.isGuest ?? !p.user;
      const stats = getParticipantStats(p);
      return [
        pName.replace(/"/g, '""') ? `"${pName.replace(/"/g, '""')}"` : '""',
        isGuest ? "Invitado" : "Cuenta",
        getAttemptsCount(p.attempts),
        stats.score ?? 0,
        stats.accuracy != null ? `${Math.round(stats.accuracy)}%` : "—",
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `participantes-${room.code}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const attemptOptions = useMemo(() => {
    const base = [
      { key: "unlimited", label: "Ilimitados" },
      { key: "1", label: "1 intento" },
      { key: "2", label: "2 intentos" },
      { key: "3", label: "3 intentos" },
      { key: "5", label: "5 intentos" },
      { key: "10", label: "10 intentos" },
    ];
    if (
      cfgMaxAttempts !== "unlimited" &&
      !base.some((o) => o.key === cfgMaxAttempts)
    ) {
      base.push({
        key: cfgMaxAttempts,
        label: `${cfgMaxAttempts} intentos`,
      });
    }
    return base;
  }, [cfgMaxAttempts]);

  if (!isAuthenticated) return null;

  const validity = room
    ? getValidityStatus(room.startDate, room.endDate)
    : { label: "—", progress: 0 };
  const statusMeta = room ? getRoomStatusMeta(room) : null;

  return (
    <>
      <Head>
        <title>
          {room?.title ? `${room.title} | Salas` : "Detalle de sala | Quizzify"}
        </title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      <div className="min-h-screen flex bg-background text-foreground">
        <Sidebar onLogout={logout} />

        <div className="flex-1 flex flex-col min-w-0">
          {/* ── Top bar ── */}
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-divider bg-background/80 backdrop-blur-lg px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex lg:hidden items-center gap-2 mr-2">
              <Brain width={22} height={22} className="fill-primary" />
              <span className="text-lg font-bold text-foreground">
                Quizzify
              </span>
            </div>

            <div className="flex-1" />

            <ThemeButton />

            <Button
              isIconOnly
              variant="light"
              radius="full"
              size="sm"
              aria-label="Notificaciones"
              className="text-default-500">
              <LuBell size={18} />
            </Button>

            <Avatar
              name={firstName}
              size="sm"
              classNames={{
                base: "bg-primary/15 text-primary font-semibold",
              }}
            />
          </header>

          {/* ── Main Content ── */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            <div className="w-full">
              {/* Back link */}
              <NextLink
                href="/room"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:opacity-80 transition-opacity mb-4">
                <LuArrowLeft size={15} />
                Salas
              </NextLink>

              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-24 text-default-400 text-sm">
                  <Spinner size="sm" color="primary" />
                  <span>Cargando detalle de la sala…</span>
                </div>
              ) : isError || !room ? (
                <div className="rounded-2xl border border-divider bg-content1 p-10 text-center flex flex-col items-center gap-3">
                  <p className="text-sm text-default-500">
                    No se pudo cargar la información de esta sala.
                  </p>
                  <Button
                    as={NextLink}
                    href="/room"
                    size="sm"
                    color="primary"
                    variant="flat"
                    radius="full">
                    Volver a salas
                  </Button>
                </div>
              ) : (
                <>
                  {/* ── Header ── */}
                  <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">
                          {room.title?.trim() || "Sala sin nombre"}
                        </h1>
                        {statusMeta && (
                          <Chip
                            size="sm"
                            variant="flat"
                            radius="full"
                            classNames={{
                              base: statusMeta.baseClass,
                              content: statusMeta.contentClass,
                            }}>
                            {statusMeta.label}
                          </Chip>
                        )}
                      </div>

                      {testId ? (
                        <NextLink
                          href={`/explore/${testId}`}
                          className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-default-500 hover:text-primary transition-colors">
                          <span>{testTitle}</span>
                          <LuExternalLink size={14} />
                        </NextLink>
                      ) : (
                        <p className="mt-1.5 text-sm text-default-500">
                          {testTitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* ── Tabs ── */}
                  <div className="mb-5">
                    <Tabs
                      size="sm"
                      variant="solid"
                      radius="full"
                      selectedKey={activeTab}
                      onSelectionChange={(key) => setActiveTab(String(key))}
                      classNames={{
                        tabList: "bg-content2",
                        cursor: "bg-background shadow-sm",
                        tabContent:
                          "text-sm font-medium group-data-[selected=true]:text-foreground text-default-500",
                      }}>
                      <Tab key="resumen" title="Resumen" />
                      <Tab key="participantes" title="Participantes" />
                      <Tab key="configuracion" title="Configuración" />
                    </Tabs>
                  </div>

                  {/* ── Tab 1: Resumen ── */}
                  {activeTab === "resumen" && (
                    <div className="flex flex-col gap-4">
                      {/* Room code card */}
                      <div className="rounded-2xl border border-divider bg-content1 p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <span className="text-xs text-default-500">
                            Código de la sala
                          </span>
                          <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tracking-[0.28em] text-foreground">
                            {room.code ? room.code.split("").join(" ") : "—"}
                          </p>
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-default-400">
                            <LuLink2 size={13} />
                            <span className="truncate max-w-xs sm:max-w-md">
                              {shareUrl}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-col gap-2 w-full sm:w-auto">
                          <Button
                            variant="bordered"
                            radius="lg"
                            size="sm"
                            startContent={
                              copiedType === "code" ? (
                                <LuCheck size={15} className="text-success" />
                              ) : (
                                <LuCopy size={15} />
                              )
                            }
                            onPress={() => handleCopy(room.code, "code")}
                            className="border-divider justify-start font-medium">
                            {copiedType === "code"
                              ? "Código copiado"
                              : "Copiar código"}
                          </Button>
                          <Button
                            variant="bordered"
                            radius="lg"
                            size="sm"
                            startContent={
                              copiedType === "link" ? (
                                <LuCheck size={15} className="text-success" />
                              ) : (
                                <LuShare2 size={15} />
                              )
                            }
                            onPress={() => handleCopy(shareUrl, "link")}
                            className="border-divider justify-start font-medium">
                            {copiedType === "link"
                              ? "Enlace copiado"
                              : "Copiar enlace"}
                          </Button>
                        </div>
                      </div>

                      {/* Validity card */}
                      <div className="rounded-2xl border border-divider bg-content1 p-5">
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-xs text-default-500">
                            Vigencia
                          </span>
                          <span className="text-xs font-medium text-primary">
                            {validity.label}
                          </span>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-content2 overflow-hidden mb-3">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${validity.progress}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-default-400">Inicio</p>
                            <p className="text-sm font-medium text-foreground mt-0.5">
                              {moment(room.startDate).format("DD MMM · HH:mm")}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-default-400">Cierre</p>
                            <p className="text-sm font-medium text-foreground mt-0.5">
                              {moment(room.endDate).format("DD MMM · HH:mm")}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Stat cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-divider bg-content1 p-5">
                          <span className="text-xs text-default-500">
                            Participantes
                          </span>
                          <p className="mt-2 text-2xl font-bold text-foreground">
                            {participantsCount}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-divider bg-content1 p-5">
                          <span className="text-xs text-default-500">
                            Intentos totales
                          </span>
                          <p className="mt-2 text-2xl font-bold text-foreground">
                            {totalAttempts ?? "—"}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-divider bg-content1 p-5">
                          <span className="text-xs text-default-500">
                            Precisión promedio
                          </span>
                          <p className="mt-2 text-2xl font-bold text-foreground">
                            {avgAccuracy != null ? `${avgAccuracy}%` : "—"}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-divider bg-content1 p-5">
                          <span className="text-xs text-default-500">
                            Mejor puntaje
                          </span>
                          <p className="mt-2 text-2xl font-bold text-foreground">
                            {bestScore != null
                              ? bestScore.toLocaleString()
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── Tab 2: Participantes ── */}
                  {activeTab === "participantes" && (
                    <div className="rounded-2xl border border-divider bg-content1 overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-divider">
                        <Input
                          isClearable
                          startContent={
                            <LuSearch
                              size={16}
                              className="text-default-400"
                              aria-hidden="true"
                            />
                          }
                          placeholder="Buscar participante..."
                          variant="bordered"
                          radius="full"
                          size="sm"
                          value={participantSearch}
                          onValueChange={setParticipantSearch}
                          onClear={() => setParticipantSearch("")}
                          classNames={{
                            base: "flex-1 min-w-[200px]",
                            inputWrapper:
                              "h-9 bg-background border-divider shadow-none data-[hover=true]:border-primary-300",
                            input: "text-sm",
                          }}
                        />

                        <Button
                          variant="bordered"
                          radius="lg"
                          size="sm"
                          isDisabled={filteredParticipants.length === 0}
                          startContent={<LuDownload size={15} />}
                          onPress={handleExportCsv}
                          className="border-divider font-medium">
                          Exportar
                        </Button>
                      </div>

                      <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_32px] gap-2 px-5 py-2.5 text-xs font-medium text-default-400 uppercase tracking-wider border-b border-divider">
                        <span>Participante</span>
                        <span className="text-center">Intentos</span>
                        <span className="text-center">Puntaje</span>
                        <span className="text-center">Precisión</span>
                        <span />
                      </div>

                      {filteredParticipants.length === 0 ? (
                        <div className="py-16 text-center text-sm text-default-400">
                          {participantSearch.trim()
                            ? `No se encontraron participantes para "${participantSearch.trim()}".`
                            : "Aún no hay participantes en esta sala."}
                        </div>
                      ) : (
                        <ul>
                          {filteredParticipants.map((participant, idx) => {
                            const pName = getParticipantName(participant);
                            const isGuest =
                              participant.isGuest ?? !participant.user;
                            const stats = getParticipantStats(participant);
                            const pScore = stats.score;
                            const pDate = stats.lastAttemptAt;

                            return (
                              <li
                                key={participant._id ?? `${pName}-${idx}`}
                                className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr_1fr_32px] gap-2 items-center px-5 py-3.5 border-b border-divider last:border-b-0 hover:bg-content2/40 transition-colors">
                                <div className="flex items-center gap-3 min-w-0">
                                  <Avatar
                                    name={getInitials(pName)}
                                    size="sm"
                                    classNames={{
                                      base: isGuest
                                        ? "bg-default-200/70 text-default-600 font-semibold shrink-0"
                                        : "bg-primary/15 text-primary font-semibold shrink-0",
                                    }}
                                  />
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">
                                      {pName}
                                    </p>
                                    <p className="text-xs text-default-400 truncate">
                                      {isGuest ? "Invitado" : "Cuenta"}
                                      {pDate
                                        ? ` · ${moment(pDate).fromNow()}`
                                        : ""}
                                    </p>
                                  </div>
                                </div>

                                <span className="text-sm text-center text-foreground">
                                  {getAttemptsCount(participant.attempts)}
                                </span>

                                <span className="text-sm text-center text-foreground">
                                  {pScore != null
                                    ? pScore.toLocaleString()
                                    : "—"}
                                </span>

                                <span className="text-sm text-center text-foreground">
                                  {stats.accuracy != null
                                    ? `${Math.round(stats.accuracy)}%`
                                    : "—"}
                                </span>

                                <div className="hidden sm:flex justify-end text-default-400">
                                  <LuChevronRight size={16} />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* ── Tab 3: Configuración ── */}
                  {activeTab === "configuracion" && (
                    <div className="rounded-2xl border border-divider bg-content1 p-5 sm:p-6 flex flex-col gap-6">
                      {/* Acceso */}
                      <div>
                        <h2 className="text-sm font-semibold text-foreground mb-3">
                          Acceso
                        </h2>
                        <div className="divide-y divide-divider">
                          <div className="flex items-center justify-between gap-4 py-3.5">
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                Sala activa
                              </p>
                              <p className="text-xs text-default-400">
                                Si la desactivas, nadie más puede entrar.
                              </p>
                            </div>
                            <Switch
                              size="sm"
                              isSelected={cfgIsActive}
                              onValueChange={setCfgIsActive}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-4 py-3.5">
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                Permitir invitados
                              </p>
                              <p className="text-xs text-default-400">
                                Entrar con el código sin crear cuenta.
                              </p>
                            </div>
                            <Switch
                              size="sm"
                              isSelected={cfgAllowGuest}
                              onValueChange={setCfgAllowGuest}
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                Intentos por persona
                              </p>
                              <p className="text-xs text-default-400">
                                Ilimitados si lo dejas vacío.
                              </p>
                            </div>
                            <Select
                              aria-label="Intentos por persona"
                              size="sm"
                              variant="bordered"
                              radius="full"
                              selectedKeys={[cfgMaxAttempts]}
                              onSelectionChange={(keys) => {
                                const val = Array.from(keys)[0];
                                if (val) setCfgMaxAttempts(String(val));
                              }}
                              className="w-40">
                              {attemptOptions.map((opt) => (
                                <SelectItem key={opt.key}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </Select>
                          </div>
                        </div>
                      </div>

                      {/* General */}
                      <div>
                        <h2 className="text-sm font-semibold text-foreground mb-3">
                          General
                        </h2>
                        <div className="divide-y divide-divider">
                          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-foreground">
                                Nombre de la sala
                              </p>
                              {isEditingTitle ? (
                                <Input
                                  size="sm"
                                  variant="bordered"
                                  placeholder="Nombre de la sala"
                                  value={cfgTitle}
                                  onValueChange={setCfgTitle}
                                  className="mt-2 max-w-md"
                                />
                              ) : (
                                <p className="text-xs text-default-400 truncate mt-0.5">
                                  {cfgTitle.trim() || "Sin nombre"}
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="bordered"
                              radius="lg"
                              onPress={() => setIsEditingTitle((v) => !v)}
                              className="border-divider">
                              {isEditingTitle ? "Listo" : "Cambiar"}
                            </Button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-foreground">
                                Vigencia
                              </p>
                              {isEditingDates ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 max-w-lg">
                                  <Input
                                    type="datetime-local"
                                    size="sm"
                                    label="Inicio"
                                    variant="bordered"
                                    value={cfgStartDate}
                                    onValueChange={setCfgStartDate}
                                  />
                                  <Input
                                    type="datetime-local"
                                    size="sm"
                                    label="Cierre"
                                    variant="bordered"
                                    value={cfgEndDate}
                                    onValueChange={setCfgEndDate}
                                  />
                                </div>
                              ) : (
                                <p className="text-xs text-default-400 mt-0.5">
                                  {cfgStartDate
                                    ? moment(cfgStartDate).format(
                                        "DD MMM HH:mm",
                                      )
                                    : "—"}{" "}
                                  –{" "}
                                  {cfgEndDate
                                    ? moment(cfgEndDate).format("DD MMM HH:mm")
                                    : "—"}
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="bordered"
                              radius="lg"
                              onPress={() => setIsEditingDates((v) => !v)}
                              className="border-divider">
                              {isEditingDates ? "Listo" : "Cambiar"}
                            </Button>
                          </div>
                        </div>
                      </div>

                      {configFeedback && (
                        <p
                          role="alert"
                          className={`text-xs font-medium ${
                            configFeedback.type === "success"
                              ? "text-success"
                              : "text-danger"
                          }`}>
                          {configFeedback.text}
                        </p>
                      )}

                      {/* Footer actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-divider">
                        <Button
                          color="danger"
                          variant="bordered"
                          radius="lg"
                          isLoading={isDeleting}
                          isDisabled={isDeleting || isSaving}
                          startContent={<LuTrash2 size={15} />}
                          onPress={handleDeleteRoom}>
                          Eliminar sala
                        </Button>

                        <Button
                          variant="bordered"
                          radius="lg"
                          isLoading={isSaving}
                          isDisabled={isSaving || isDeleting}
                          onPress={handleSaveConfig}
                          className="border-divider font-medium">
                          Guardar cambios
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
