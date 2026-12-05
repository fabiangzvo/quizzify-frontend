import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import moment from "moment";
import "moment/locale/es";
import { Avatar, Button, Input, Spinner } from "@heroui/react";
import {
  LuBell,
  LuClock,
  LuCrown,
  LuFlag,
  LuHelpCircle,
  LuListOrdered,
  LuLock,
  LuPause,
  LuPlay,
  LuRepeat,
  LuTrophy,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import Quiz, { QuizCompletionResult } from "@components/quiz";
import ThemeButton from "@components/themeButton";
import { joinRoomByCode } from "@api/room";
import { getTestById, getTestDetails } from "@api/test";
import { RoomJoinResponse } from "@/types/Room";
import { TestUnpopulated } from "@/types/Test";
import { AuthContext } from "@context/AuthContext";
import { UserContext } from "@context/UserContext";
import { useGuestRoomStore } from "@/store/useGuestRoomStore";

moment.locale("es");

type LobbyState =
  | "loading"
  | "guest"
  | "user"
  | "login"
  | "soon"
  | "closed"
  | "paused"
  | "noatt"
  | "nf"
  | "playing"
  | "res";

interface RoomErrorMeta {
  startDate?: string;
  endDate?: string;
  maxAttempts?: number;
}

function getInitials(name?: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function SalaJoinPage() {
  const router = useRouter();
  const code =
    typeof router.query.roomId === "string" ? router.query.roomId : "";

  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  const guestRooms = useGuestRoomStore((state) => state.rooms);
  const setStoredGuestName = useGuestRoomStore((state) => state.setGuestName);

  const [lobbyState, setLobbyState] = useState<LobbyState>("loading");
  const [room, setRoom] = useState<RoomJoinResponse | null>(null);
  const [errorMeta, setErrorMeta] = useState<RoomErrorMeta | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestNameError, setGuestNameError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [notifyArmed, setNotifyArmed] = useState(false);

  const [quizData, setQuizData] = useState<TestUnpopulated | null>(null);
  const [isStartingQuiz, setIsStartingQuiz] = useState(false);
  const [startError, setStartError] = useState("");
  const [quizResult, setQuizResult] = useState<QuizCompletionResult | null>(
    null,
  );
  const [countdown, setCountdown] = useState({
    days: "00",
    hours: "00",
    minutes: "00",
  });

  useEffect(() => {
    refreshAuthContext();
  }, [refreshAuthContext]);

  const fetchRoom = useCallback(async () => {
    if (!code.trim()) return;
    setLobbyState("loading");
    setStartError("");

    try {
      const response = await joinRoomByCode(code.trim());
      if (response?.status === 200 && response.data) {
        setRoom(response.data);
        setErrorMeta(null);

        if (isAuthenticated) {
          setLobbyState("user");
        } else {
          const storeState = useGuestRoomStore.getState();
          const guestRecord = storeState.rooms[response.data._id];
          const savedName =
            guestRecord?.participantName || storeState.guestName;
          if (savedName) {
            setGuestName((prev) => prev || savedName);
          }

          const roomMax = response.data.maxAttempts;
          if (roomMax != null && (guestRecord?.attemptsUsed ?? 0) >= roomMax) {
            setLobbyState("noatt");
          } else {
            setLobbyState("guest");
          }
        }
        return;
      }

      const errRes = response as unknown as {
        status?: number;
        data?: { message?: string; meta?: RoomErrorMeta };
      };
      const status = errRes?.status;
      const msg = errRes?.data?.message;
      const meta = errRes?.data?.meta ?? null;
      setErrorMeta(meta);

      if (
        status === 401 ||
        msg === "Authentication required to join this room"
      ) {
        setLobbyState("login");
      } else if (msg === "Room has not started yet") {
        setLobbyState("soon");
      } else if (msg === "Room has already ended") {
        setLobbyState("closed");
      } else if (msg === "Room is closed") {
        setLobbyState("paused");
      } else if (msg === "Maximum attempts reached for this room") {
        setLobbyState("noatt");
      } else {
        setLobbyState("nf");
      }
    } catch {
      setLobbyState("nf");
    }
  }, [code, isAuthenticated]);

  useEffect(() => {
    if (router.isReady && code) {
      fetchRoom();
    }
  }, [router.isReady, code, fetchRoom]);

  /* ── Live countdown for "soon" state ── */
  const soonTargetDate = errorMeta?.startDate ?? room?.startDate;
  useEffect(() => {
    if (lobbyState !== "soon" || !soonTargetDate) return;

    const updateCountdown = () => {
      const diff = moment(soonTargetDate).diff(moment());
      if (diff <= 0) {
        setCountdown({ days: "00", hours: "00", minutes: "00" });
        fetchRoom();
        return;
      }
      const duration = moment.duration(diff);
      const days = Math.floor(duration.asDays());
      const hours = duration.hours();
      const minutes = duration.minutes();
      setCountdown({
        days: String(days).padStart(2, "0"),
        hours: String(hours).padStart(2, "0"),
        minutes: String(minutes).padStart(2, "0"),
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 30000);
    return () => clearInterval(interval);
  }, [lobbyState, soonTargetDate, fetchRoom]);

  const testObj = room && typeof room.test !== "string" ? room.test : undefined;
  const testId = room
    ? typeof room.test === "string"
      ? room.test
      : room.test?._id
    : undefined;
  const testTitle = testObj?.title ?? "Cuestionario";
  const questionCount = testObj?.total ?? testObj?.questions?.length ?? null;
  const estimatedMinutes =
    questionCount != null ? Math.max(1, Math.round(questionCount * 0.5)) : null;

  const firstName = user?.fullName?.split(" ")[0] ?? "participante";
  const maxAttempts = room?.maxAttempts ?? errorMeta?.maxAttempts ?? null;
  const attemptsUsed = room?.attemptsUsed ?? 0;
  const remainingAttempts =
    maxAttempts != null ? Math.max(0, maxAttempts - attemptsUsed) : null;

  const closingLabel = useMemo(() => {
    const endIso = room?.endDate ?? errorMeta?.endDate;
    if (!endIso) return "Abierta";
    const days = moment(endIso).diff(moment(), "days");
    if (days >= 1) {
      return `Abierta · cierra en ${days} ${days === 1 ? "día" : "días"}`;
    }
    const hours = moment(endIso).diff(moment(), "hours");
    if (hours >= 1) {
      return `Abierta · cierra en ${hours} ${hours === 1 ? "hora" : "horas"}`;
    }
    return "Abierta · cierra pronto";
  }, [room?.endDate, errorMeta?.endDate]);

  const startQuiz = useCallback(
    async (isGuestEntry: boolean) => {
      if (isGuestEntry && !guestName.trim()) {
        setGuestNameError("Ingresa tu nombre o apodo para continuar.");
        return;
      }
      if (!testId || !room?._id) {
        setStartError("No se encontró el cuestionario asociado a esta sala.");
        return;
      }

      if (isGuestEntry) {
        const guestRecord = guestRooms[room._id];
        if (
          maxAttempts != null &&
          (guestRecord?.attemptsUsed ?? 0) >= maxAttempts
        ) {
          setLobbyState("noatt");
          return;
        }
        setStoredGuestName(guestName.trim());
      }

      setGuestNameError("");
      setStartError("");
      setIsStartingQuiz(true);

      await router.push({
        pathname: `/test/${testId}`,
        query: {
          roomId: room._id,
          roomCode: room.code || code.trim(),
        },
      });
    },
    [
      code,
      guestName,
      guestRooms,
      maxAttempts,
      room?._id,
      room?.code,
      router,
      setStoredGuestName,
      testId,
    ],
  );

  const handleManualCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/room/${encodeURIComponent(cleaned)}`);
  };

  const handleNotifyMe = async () => {
    setNotifyArmed(true);
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        await Notification.requestPermission();
      } catch {
        /* empty */
      }
    }
  };

  /* ── Playing state ── */
  if (lobbyState === "playing" && quizData && room) {
    return (
      <>
        <Head>
          <title>{quizData.title} | Quizzify</title>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="icon" href="/lightBrain.svg" sizes="any" />
        </Head>
        <Quiz
          testId={quizData._id}
          items={quizData.questions}
          quizTitle={quizData.title}
          roomId={room._id}
          participantName={
            isAuthenticated
              ? user?.fullName || firstName
              : guestName.trim() || "Invitado"
          }
          onExit={() => setLobbyState(isAuthenticated ? "user" : "guest")}
          onComplete={(result) => {
            setQuizResult(result);
            setLobbyState("res");
          }}
        />
      </>
    );
  }

  /* ── Result Podium state ── */
  if (lobbyState === "res" && quizResult) {
    const canReplay = remainingAttempts === null || remainingAttempts > 1;
    return (
      <>
        <Head>
          <title>Resultado | Quizzify</title>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="icon" href="/lightBrain.svg" sizes="any" />
        </Head>

        <div className="min-h-screen w-full flex flex-col bg-content1 text-foreground">
          <div className="flex-1 flex flex-col p-6 sm:p-10 bg-[radial-gradient(circle_at_50%_0%,rgba(255,90,54,0.22)_0%,transparent_65%)] text-center">
            <div className="flex items-center justify-between w-full max-w-5xl mx-auto mb-6">
              <NextLink
                href="/explore"
                className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Brain width={20} height={20} className="fill-primary" />
                Quizzify
              </NextLink>
              <ThemeButton />
            </div>

            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-xl mx-auto">
              <p className="text-xs text-default-400">
                {room?.title || testTitle}
              </p>
              <p className="text-sm font-medium text-primary mt-4">
                ¡Cuestionario completado!
              </p>
              <p className="text-4xl sm:text-5xl font-bold text-foreground mt-1">
                {quizResult.score.toLocaleString()}
              </p>
              <p className="text-xs sm:text-sm text-default-500 mt-1">
                puntos · {quizResult.correctAnswers} de{" "}
                {quizResult.totalQuestions} correctas ·{" "}
                {formatTime(quizResult.time)}
              </p>

              {/* Podium */}
              <div className="flex items-end justify-center gap-3 max-w-sm mx-auto mt-7 mb-6">
                <div className="flex-1 h-16 rounded-t-xl bg-content2 border border-b-0 border-divider flex flex-col items-center justify-start pt-2.5 text-xs text-default-500">
                  <span className="font-semibold">2.º</span>
                  <span>—</span>
                </div>
                <div className="flex-1 h-28 rounded-t-xl bg-primary text-white flex flex-col items-center justify-start pt-3 text-xs shadow-md">
                  <LuCrown size={18} className="mb-1" />
                  <span className="font-semibold">Tú</span>
                  <span className="font-bold">
                    {quizResult.score.toLocaleString()}
                  </span>
                </div>
                <div className="flex-1 h-12 rounded-t-xl bg-content2/60 border border-dashed border-b-0 border-divider flex flex-col items-center justify-start pt-2 text-xs text-default-400">
                  <span>—</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 max-w-sm mx-auto">
                <Button
                  color="primary"
                  radius="lg"
                  isDisabled={!canReplay}
                  onPress={() =>
                    setLobbyState(isAuthenticated ? "user" : "guest")
                  }
                  className="flex-1 font-semibold text-white">
                  Jugar otra vez
                  {remainingAttempts != null && (
                    <span className="opacity-75 text-xs">
                      ({Math.max(0, remainingAttempts - 1)} restante)
                    </span>
                  )}
                </Button>

                {isAuthenticated && (
                  <Button
                    as={NextLink}
                    href="/results"
                    variant="bordered"
                    radius="lg"
                    className="flex-1 border-divider font-medium">
                    Mis respuestas
                  </Button>
                )}
              </div>

              {!isAuthenticated && (
                <p className="text-xs text-default-400 mt-4">
                  ¿Entraste como invitado?{" "}
                  <NextLink
                    href="/auth/signUp"
                    className="text-primary font-medium hover:underline">
                    Crea una cuenta
                  </NextLink>{" "}
                  para guardar tu progreso.
                </p>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  /* ── Chip & Left-panel metadata by state ── */
  const chipConfig: Record<
    Exclude<LobbyState, "loading" | "playing" | "res">,
    { icon: JSX.Element; text: string }
  > = {
    guest: {
      icon: <span className="h-2 w-2 rounded-full bg-primary inline-block" />,
      text: closingLabel,
    },
    user: {
      icon: <span className="h-2 w-2 rounded-full bg-primary inline-block" />,
      text: closingLabel,
    },
    login: {
      icon: <LuLock size={12} className="text-primary" />,
      text: "Solo con cuenta",
    },
    soon: {
      icon: <LuClock size={12} className="text-warning" />,
      text: "Programada",
    },
    closed: {
      icon: <LuFlag size={12} className="text-default-400" />,
      text: "Cerrada",
    },
    paused: {
      icon: <LuPause size={12} className="text-default-400" />,
      text: "Pausada",
    },
    noatt: {
      icon: <span className="h-2 w-2 rounded-full bg-primary inline-block" />,
      text: closingLabel,
    },
    nf: {
      icon: <LuHelpCircle size={12} className="text-default-400" />,
      text: "Sin sala",
    },
  };

  const activeChip =
    lobbyState !== "loading" && lobbyState !== "playing" && lobbyState !== "res"
      ? chipConfig[lobbyState]
      : undefined;

  const isNotFound = lobbyState === "nf";

  return (
    <>
      <Head>
        <title>
          {room?.title
            ? `${room.title} | Quizzify`
            : "Unirse a sala | Quizzify"}
        </title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      <div className="min-h-screen w-full bg-content1 text-foreground">
        {lobbyState === "loading" ? (
          <div className="min-h-screen flex flex-col items-center justify-center gap-3">
            <Spinner color="primary" size="lg" />
            <p className="text-sm text-default-500">
              Verificando sala {code ? code.toUpperCase() : ""}…
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr] min-h-screen">
            {/* ── Left Hero Column ── */}
            <div className="p-6 sm:p-10 lg:p-14 bg-[radial-gradient(circle_at_0%_0%,rgba(255,90,54,0.2)_0%,transparent_65%)] border-b md:border-b-0 md:border-r border-divider flex flex-col">
              <div className="flex items-center justify-between mb-7">
                <NextLink
                  href="/explore"
                  className="inline-flex items-center gap-2 font-semibold text-foreground">
                  <Brain width={22} height={22} className="fill-primary" />
                  <span>Quizzify</span>
                </NextLink>
                <ThemeButton />
              </div>

              {activeChip && (
                <span className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full bg-content2 text-default-600 w-max">
                  {activeChip.icon}
                  {activeChip.text}
                </span>
              )}

              <h1 className="text-2xl sm:text-[26px] font-bold leading-snug text-foreground mt-4">
                {isNotFound
                  ? "No encontramos esta sala"
                  : room?.title?.trim() || testTitle}
              </h1>

              <p className="text-sm text-default-500 mt-1.5">
                {isNotFound
                  ? "El enlace puede estar incompleto o la sala fue eliminada."
                  : testTitle}
              </p>

              {!isNotFound && (
                <div className="my-6 flex flex-col gap-2.5 text-sm text-default-600">
                  {questionCount != null && (
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-content2 flex items-center justify-center text-primary">
                        <LuListOrdered size={15} />
                      </span>
                      <span>{questionCount} preguntas</span>
                    </div>
                  )}
                  {estimatedMinutes != null && (
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-content2 flex items-center justify-center text-primary">
                        <LuClock size={15} />
                      </span>
                      <span>Unos {estimatedMinutes} minutos</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-content2 flex items-center justify-center text-primary">
                      <LuRepeat size={15} />
                    </span>
                    <span>
                      {maxAttempts != null
                        ? `${maxAttempts} ${maxAttempts === 1 ? "intento" : "intentos"} por persona`
                        : "Intentos ilimitados"}
                    </span>
                  </div>
                </div>
              )}

              {!isNotFound && room?.totalParticipants != null && (
                <div className="mt-auto pt-4 flex items-center gap-3 text-xs text-default-400">
                  <span>
                    {room.totalParticipants}{" "}
                    {room.totalParticipants === 1
                      ? "persona ya jugó"
                      : "personas ya jugaron"}
                  </span>
                </div>
              )}
            </div>

            {/* ── Right Action Column ── */}
            <div className="p-6 sm:p-10 lg:p-14 flex flex-col justify-center">
              <div className="w-full max-w-md mx-auto">
                {/* Case 1: Guest */}
                {lobbyState === "guest" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      startQuiz(true);
                    }}
                    className="flex flex-col">
                    <h2 className="text-xl font-semibold text-foreground">
                      Entra a jugar
                    </h2>
                    <p className="text-xs text-default-400 mt-1">
                      No necesitas cuenta para esta sala.
                      {maxAttempts != null && room?._id && (
                        <>
                          {" "}
                          Te quedan{" "}
                          {Math.max(
                            0,
                            maxAttempts -
                              (guestRooms[room._id]?.attemptsUsed ?? 0),
                          )}{" "}
                          de {maxAttempts} intentos.
                        </>
                      )}
                    </p>

                    <Input
                      placeholder="Tu nombre o apodo"
                      variant="bordered"
                      radius="lg"
                      value={guestName}
                      onValueChange={(val) => {
                        setGuestName(val);
                        if (guestNameError) setGuestNameError("");
                      }}
                      isInvalid={Boolean(guestNameError)}
                      errorMessage={guestNameError}
                      className="mt-5 mb-3"
                    />

                    {startError && (
                      <p className="text-xs text-danger mb-3">{startError}</p>
                    )}

                    <Button
                      type="submit"
                      color="primary"
                      radius="lg"
                      isLoading={isStartingQuiz}
                      className="w-full font-semibold text-white">
                      Entrar
                    </Button>

                    <p className="text-xs text-default-400 text-center mt-4">
                      ¿Tienes cuenta?{" "}
                      <NextLink
                        href="/auth/signIn"
                        className="text-primary font-medium hover:underline">
                        Inicia sesión
                      </NextLink>{" "}
                      y guarda tu progreso
                    </p>
                  </form>
                )}

                {/* Case 2: Authenticated User */}
                {lobbyState === "user" && (
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3 mb-5">
                      <Avatar
                        name={getInitials(user?.fullName || firstName)}
                        classNames={{
                          base: "bg-primary/15 text-primary font-semibold",
                        }}
                      />
                      <div>
                        <p className="text-base font-semibold text-foreground">
                          Hola, {firstName}
                        </p>
                        <p className="text-xs text-default-400">
                          ¿No eres {firstName}?{" "}
                          <button
                            type="button"
                            onClick={() => {
                              logout();
                              router.push("/auth/signIn");
                            }}
                            className="text-primary hover:underline">
                            Cambiar
                          </button>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-5">
                      <div className="rounded-xl bg-content2 p-3">
                        <p className="text-xs text-default-400">Te quedan</p>
                        <p className="text-lg font-semibold text-foreground mt-0.5">
                          {remainingAttempts != null && maxAttempts != null
                            ? `${remainingAttempts} de ${maxAttempts}`
                            : "Ilimitados"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-content2 p-3">
                        <p className="text-xs text-default-400">Tu mejor</p>
                        <p className="text-lg font-semibold text-foreground mt-0.5">
                          {room?.bestScore != null
                            ? room.bestScore.toLocaleString()
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {startError && (
                      <p className="text-xs text-danger mb-3">{startError}</p>
                    )}

                    <Button
                      color="primary"
                      radius="lg"
                      isLoading={isStartingQuiz}
                      startContent={!isStartingQuiz && <LuPlay size={16} />}
                      onPress={() => startQuiz(false)}
                      className="w-full font-semibold text-white">
                      Comenzar
                    </Button>

                    <p className="text-xs text-default-400 text-center mt-3.5">
                      El intento cuenta desde que comienzas.
                    </p>
                  </div>
                )}

                {/* Case 3: Login Required */}
                {lobbyState === "login" && (
                  <div className="flex flex-col">
                    <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-4">
                      <LuLock size={22} />
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      Inicia sesión para entrar
                    </h2>
                    <p className="text-xs text-default-400 mt-1.5 mb-6 leading-relaxed">
                      Quien creó esta sala pidió que cada participante tenga
                      cuenta. Te traemos de vuelta aquí.
                    </p>

                    <Button
                      as={NextLink}
                      href="/auth/signIn"
                      color="primary"
                      radius="lg"
                      className="w-full font-semibold text-white">
                      Iniciar sesión
                    </Button>
                    <Button
                      as={NextLink}
                      href="/auth/signUp"
                      variant="bordered"
                      radius="lg"
                      className="w-full border-divider mt-2.5 font-medium">
                      Crear cuenta
                    </Button>
                  </div>
                )}

                {/* Case 4: Scheduled / Soon */}
                {lobbyState === "soon" && (
                  <div className="flex flex-col">
                    <p className="text-xs text-default-400">
                      {soonTargetDate
                        ? `Abre el ${moment(soonTargetDate).format("DD MMM. [a las] HH:mm")}`
                        : "Esta sala abrirá pronto"}
                    </p>

                    <div className="grid grid-cols-3 gap-2.5 my-5">
                      {[
                        { val: countdown.days, label: "días" },
                        { val: countdown.hours, label: "horas" },
                        { val: countdown.minutes, label: "min" },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl bg-content2 py-3.5 text-center">
                          <p className="font-mono text-2xl font-semibold text-warning">
                            {item.val}
                          </p>
                          <p className="text-xs text-default-400">
                            {item.label}
                          </p>
                        </div>
                      ))}
                    </div>

                    <Button
                      color="primary"
                      radius="lg"
                      variant={notifyArmed ? "flat" : "solid"}
                      startContent={<LuBell size={16} />}
                      onPress={handleNotifyMe}
                      className={`w-full font-semibold ${notifyArmed ? "" : "text-white"}`}>
                      {notifyArmed ? "Aviso activado" : "Avísame cuando abra"}
                    </Button>

                    <p className="text-xs text-default-400 text-center mt-3.5">
                      Puedes dejar esta página abierta; se activará sola.
                    </p>
                  </div>
                )}

                {/* Case 5: Closed */}
                {lobbyState === "closed" && (
                  <div className="flex flex-col">
                    <div className="w-12 h-12 rounded-2xl bg-content2 text-default-500 flex items-center justify-center mb-4">
                      <LuFlag size={22} />
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      Esta sala ya cerró
                    </h2>
                    <p className="text-xs text-default-400 mt-1.5 mb-6 leading-relaxed">
                      {errorMeta?.endDate
                        ? `Cerró el ${moment(errorMeta.endDate).format("DD MMM. [a las] HH:mm")}. Ya no se aceptan intentos.`
                        : "Ya no se aceptan intentos para esta sala."}
                    </p>

                    <Button
                      as={NextLink}
                      href="/explore"
                      color="primary"
                      radius="lg"
                      className="w-full font-semibold text-white">
                      Explorar otros cuestionarios
                    </Button>
                  </div>
                )}

                {/* Case 6: Paused */}
                {lobbyState === "paused" && (
                  <div className="flex flex-col">
                    <div className="w-12 h-12 rounded-2xl bg-content2 text-default-500 flex items-center justify-center mb-4">
                      <LuPause size={22} />
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      La sala está en pausa
                    </h2>
                    <p className="text-xs text-default-400 mt-1.5 mb-6 leading-relaxed">
                      Quien la creó la desactivó por un momento. Vuelve a
                      intentar más tarde.
                    </p>

                    <Button
                      variant="bordered"
                      radius="lg"
                      onPress={fetchRoom}
                      className="w-full border-divider font-medium">
                      Reintentar
                    </Button>
                  </div>
                )}

                {/* Case 7: No Attempts Left */}
                {lobbyState === "noatt" && (
                  <div className="flex flex-col">
                    <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-4">
                      <LuTrophy size={22} />
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      Ya jugaste tus {maxAttempts ?? ""} intentos
                    </h2>
                    <p className="text-xs text-default-400 mt-1.5 mb-5">
                      Tu mejor resultado queda en el ranking.
                    </p>

                    <Button
                      as={NextLink}
                      href="/results"
                      color="primary"
                      radius="lg"
                      className="w-full font-semibold text-white">
                      Ver mis respuestas
                    </Button>
                    <Button
                      isDisabled
                      variant="flat"
                      radius="lg"
                      className="w-full mt-2.5">
                      Sin intentos disponibles
                    </Button>
                  </div>
                )}

                {/* Case 8: Not Found */}
                {lobbyState === "nf" && (
                  <form
                    onSubmit={handleManualCodeSubmit}
                    className="flex flex-col">
                    <h2 className="text-xl font-semibold text-foreground">
                      Prueba con el código
                    </h2>
                    <p className="text-xs text-default-400 mt-1">
                      Son 6 letras y números, por ejemplo KFZR49.
                    </p>

                    <Input
                      maxLength={6}
                      placeholder="······"
                      variant="bordered"
                      radius="lg"
                      value={manualCode}
                      onValueChange={(val) => setManualCode(val.toUpperCase())}
                      className="mt-5 mb-3"
                      classNames={{
                        input:
                          "text-center font-mono text-xl tracking-[0.4em] uppercase",
                      }}
                    />

                    <Button
                      type="submit"
                      color="primary"
                      radius="lg"
                      className="w-full font-semibold text-white">
                      Entrar a la sala
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
