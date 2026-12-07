import { useCallback, useEffect, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { Button } from "@heroui/react";
import {
  LuBarChart3,
  LuCheck,
  LuClock,
  LuCompass,
  LuPencil,
  LuPlay,
  LuPlus,
  LuRefreshCw,
  LuShuffle,
  LuStar,
  LuUsers,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import ThemeButton from "@components/themeButton";
import { getAllTest } from "@api/test";
import { TestBasicInfo } from "@/types/Test";

const DEMO_OPTIONS = [
  { key: "A", label: "Vargas Llosa", color: "#FF6440", isCorrect: false },
  { key: "B", label: "García Márquez", color: "#0F9D6B", isCorrect: true },
  { key: "C", label: "Julio Cortázar", color: "#E07A0B", isCorrect: false },
  { key: "D", label: "Isabel Allende", color: "#E8365D", isCorrect: false },
];

const FEATURES = [
  {
    icon: LuPencil,
    title: "Crea en minutos",
    desc: "Puntos, tiempo límite y explicación por pregunta.",
  },
  {
    icon: LuUsers,
    title: "Salas con código",
    desc: "Vigencia, intentos máximos e invitados.",
  },
  {
    icon: LuShuffle,
    title: "Opciones mezcladas",
    desc: "Cada persona las ve en otro orden.",
  },
  {
    icon: LuRefreshCw,
    title: "Repasa lo que fallaste",
    desc: "Vuelve solo a las preguntas falladas.",
  },
  {
    icon: LuBarChart3,
    title: "Resultados claros",
    desc: "Precisión, nota promedio y mejor puntaje.",
  },
  {
    icon: LuCompass,
    title: "Explora y practica",
    desc: "Cuestionarios públicos por etiquetas.",
  },
];

const STEPS = [
  {
    num: "1",
    title: "Crea tu cuestionario",
    desc: "Preguntas, opciones, puntos y tiempo.",
  },
  {
    num: "2",
    title: "Abre una sala",
    desc: "Elige la vigencia y comparte el código.",
  },
  {
    num: "3",
    title: "Revisa y aprende",
    desc: "Mira qué preguntas costaron más.",
  },
];

const FALLBACK_EXPLORE = [
  {
    id: "",
    tag: "General",
    color: "#E04A26",
    questions: 10,
    title: "Desafío de cultura general",
  },
  {
    id: "",
    tag: "Naruto",
    color: "#14A38B",
    questions: 10,
    title: "Misión Hokage",
  },
  {
    id: "",
    tag: "Ciencia",
    color: "#5B55E8",
    questions: 8,
    title: "Sistema solar express",
  },
  {
    id: "",
    tag: "Idiomas",
    color: "#E8365D",
    questions: 6,
    title: "Inglés para principiantes",
  },
];

const CARD_COLORS = ["#E04A26", "#14A38B", "#5B55E8", "#E8365D"];

export default function Landing() {
  const router = useRouter();

  /* ── Room code input ── */
  const [roomCode, setRoomCode] = useState("");
  const [codeError, setCodeError] = useState("");

  /* ── Interactive demo quiz ── */
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [points, setPoints] = useState(0);
  const [hint, setHint] = useState<{
    text: string;
    tone: "muted" | "error" | "success";
  }>({ text: "Elige una respuesta", tone: "muted" });

  /* ── Public tests for Explore preview ── */
  const [publicTests, setPublicTests] = useState<TestBasicInfo[]>([]);

  useEffect(() => {
    getAllTest()
      .then((data) => {
        if (Array.isArray(data)) {
          const published = data.filter(
            (t) => t.isPublished !== false && t.status !== "draft",
          );
          setPublicTests(published.slice(0, 4));
        }
      })
      .catch(() => {});
  }, []);

  const resetDemo = useCallback(() => {
    setLocked(false);
    setSelectedKey(null);
    setSecondsLeft(30);
    setPoints(0);
    setHint({ text: "Elige una respuesta", tone: "muted" });
  }, []);

  useEffect(() => {
    if (locked) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          resetDemo();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [locked, resetDemo]);

  const handleConfirmDemo = () => {
    if (locked) {
      resetDemo();
      return;
    }
    if (!selectedKey) {
      setHint({ text: "Elige una opción primero", tone: "error" });
      return;
    }
    setLocked(true);
    const chosen = DEMO_OPTIONS.find((o) => o.key === selectedKey);
    if (chosen?.isCorrect) {
      setPoints(1000);
      setHint({ text: "¡Correcto! +1,000", tone: "success" });
    } else {
      setHint({ text: "Incorrecta, era la B", tone: "error" });
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.trim().toUpperCase();
    if (cleaned.length < 6) {
      setCodeError("El código tiene 6 caracteres");
      return;
    }
    router.push(`/room/${encodeURIComponent(cleaned)}`);
  };

  const ringOffset = (113.1 * (1 - secondsLeft / 30)).toFixed(1);

  const exploreItems =
    publicTests.length > 0
      ? publicTests.map((t, idx) => ({
          id: t.id,
          tag: t.topic || "General",
          color: CARD_COLORS[idx % CARD_COLORS.length],
          questions: t.total || 10,
          title: t.title,
        }))
      : FALLBACK_EXPLORE;

  return (
    <div
      lang="es"
      className="min-h-screen bg-background text-foreground flex flex-col">
      {/* ── Top Navbar ── */}
      <header className="sticky top-0 z-30 border-b border-divider bg-content1/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <NextLink
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-foreground shrink-0">
            <Brain width={22} height={22} className="fill-primary" />
            <span>Quizzify</span>
          </NextLink>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-default-500">
            <a
              href="#funciones"
              className="hover:text-foreground transition-colors">
              Funciones
            </a>
            <a
              href="#como-funciona"
              className="hover:text-foreground transition-colors">
              Cómo funciona
            </a>
            <a
              href="#salas"
              className="hover:text-foreground transition-colors">
              Salas
            </a>
            <NextLink
              href="/explore"
              className="hover:text-foreground transition-colors">
              Explorar
            </NextLink>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeButton />
            <Button
              as={NextLink}
              href="/auth/signIn"
              variant="bordered"
              radius="full"
              size="sm"
              className="border-divider font-semibold text-foreground">
              Iniciar sesión
            </Button>
            <Button
              as={NextLink}
              href="/auth/signUp"
              color="primary"
              radius="full"
              size="sm"
              className="font-semibold text-white">
              Crear cuenta
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="bg-content1 border-b border-divider">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-10 px-4 sm:px-6 py-12 lg:py-16 items-center">
            {/* Left column */}
            <div>
              <span className="inline-block text-[11px] font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                • Cuestionarios que enseñan
              </span>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.1] text-foreground mt-4 mb-3">
                Crea cuestionarios, abre salas y{" "}
                <span className="text-primary">
                  aprende de cada respuesta.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-default-500 mb-6 max-w-xl">
                Arma un cuestionario en minutos, compártelo con un código y
                revisa al instante quién acertó y por qué.
              </p>

              <div className="flex flex-wrap gap-2.5 mb-6">
                <Button
                  as={NextLink}
                  href="/auth/signUp"
                  color="primary"
                  radius="full"
                  startContent={<LuPlus size={16} />}
                  className="font-semibold text-white">
                  Crear cuestionario
                </Button>
                <Button
                  as={NextLink}
                  href="/explore"
                  variant="bordered"
                  radius="full"
                  startContent={<LuCompass size={16} />}
                  className="border-divider font-semibold text-foreground">
                  Explorar
                </Button>
              </div>

              <form
                onSubmit={handleJoinRoom}
                className="rounded-2xl bg-[#2A2838] p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-2.5 text-white">
                <div className="flex-1 min-w-[160px]">
                  <span className="inline-block text-[10px] font-semibold bg-primary/20 text-primary-300 px-2.5 py-0.5 rounded-full">
                    Código
                  </span>
                  <p className="text-xs font-semibold mt-1">
                    ¿Te invitaron a una sala?
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    aria-label="Código de sala"
                    maxLength={6}
                    placeholder="Ej. 7HZ9PE"
                    value={roomCode}
                    onChange={(e) => {
                      setRoomCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, ""),
                      );
                      if (codeError) setCodeError("");
                    }}
                    className="w-28 h-9 bg-white/10 border border-white/20 rounded-full text-white text-center text-xs font-semibold tracking-widest placeholder:text-white/40 placeholder:tracking-normal focus:outline-none focus:border-primary"
                  />
                  <Button
                    type="submit"
                    color="primary"
                    radius="full"
                    size="sm"
                    className="font-semibold text-white px-4">
                    Unirse
                  </Button>
                </div>
              </form>
              <p className="text-xs text-danger min-h-[18px] mt-1.5">
                {codeError}
              </p>
            </div>

            {/* Right column: Interactive Demo Quiz */}
            <div className="relative py-6 sm:px-3">
              {/* Floating points badge */}
              <div className="absolute left-0 top-0 z-10 rounded-xl border border-divider bg-content1 shadow-sm flex items-center gap-1.5 px-3 py-1.5">
                <LuStar size={16} className="text-primary" />
                <strong className="text-sm font-bold">{points.toLocaleString()}</strong>
                <span className="text-xs text-default-500">pts</span>
              </div>

              {/* Main demo question card */}
              <div className="rounded-2xl border border-divider bg-content1 p-5 shadow-md">
                <div className="flex justify-between items-start gap-3 mb-4">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      <span className="text-[11px] font-semibold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                        Opción múltiple
                      </span>
                      <span className="text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 px-2.5 py-0.5 rounded-full">
                        1,000 pts
                      </span>
                    </div>
                    <h3 className="text-base font-bold leading-snug text-foreground">
                      ¿Quién escribió «Cien años de soledad»?
                    </h3>
                  </div>

                  {/* Countdown ring */}
                  <div className="relative w-11 h-11 shrink-0">
                    <svg width="44" height="44" className="-rotate-90">
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                        className="text-default-200"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        stroke="#FF6440"
                        strokeWidth="4"
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray="113.1"
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="absolute inset-0 grid place-items-center font-bold text-xs text-foreground">
                      {secondsLeft}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DEMO_OPTIONS.map((opt) => {
                    const isSelected = selectedKey === opt.key;
                    let borderBg =
                      "border-divider bg-background hover:border-primary/50";

                    if (locked) {
                      if (opt.isCorrect) {
                        borderBg =
                          "border-emerald-500 bg-emerald-500/10 text-foreground";
                      } else if (isSelected) {
                        borderBg =
                          "border-rose-500 bg-rose-500/10 text-foreground";
                      }
                    } else if (isSelected) {
                      borderBg = "border-primary bg-primary/10";
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          if (locked) return;
                          setSelectedKey(opt.key);
                          setHint({
                            text: "Respuesta seleccionada",
                            tone: "muted",
                          });
                        }}
                        className={`flex items-center gap-2.5 p-2.5 border-1.5 rounded-xl text-xs font-medium text-left transition-colors ${borderBg}`}>
                        <span
                          className="w-6 h-6 rounded-lg grid place-items-center text-white text-[11px] font-bold shrink-0"
                          style={{ background: opt.color }}>
                          {opt.key}
                        </span>
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 mt-4">
                  <span
                    className={`text-xs font-medium ${
                      hint.tone === "success"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : hint.tone === "error"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-default-400"
                    }`}>
                    {hint.text}
                  </span>
                  <Button
                    color="primary"
                    radius="full"
                    size="sm"
                    onPress={handleConfirmDemo}
                    className="font-semibold text-white">
                    {locked ? "Reintentar" : "Confirmar"}
                  </Button>
                </div>
              </div>

              {/* Floating bottom-right result card */}
              <div className="absolute right-0 bottom-0 rounded-xl border border-divider bg-content1 shadow-md w-44 p-3">
                <span className="text-[10px] font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                  Resultado
                </span>
                <p className="text-base font-extrabold leading-tight mt-1.5 mb-1.5 text-foreground">
                  Acertaste 9 de 10
                </p>
                <div className="flex gap-1 h-1.5">
                  <span className="flex-1 bg-rose-300 rounded-full" />
                  <span className="flex-[9] bg-emerald-500 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Funciones ── */}
        <section id="funciones" className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
          <span className="inline-block text-[11px] font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
            Funciones
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-2.5 mb-6">
            Todo lo que necesitas para evaluar sin complicarte
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-divider bg-content1 p-5">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 grid place-items-center mb-3 text-primary">
                    <Icon size={18} />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {f.title}
                  </h3>
                  <p className="text-xs text-default-500 mt-1">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Cómo funciona ── */}
        <section
          id="como-funciona"
          className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
          <span className="inline-block text-[11px] font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
            Cómo funciona
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-2.5 mb-6">
            De la idea a los resultados en tres pasos
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-2xl border border-divider bg-content1 p-5">
                <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary font-bold text-xs grid place-items-center mb-3">
                  {s.num}
                </div>
                <h3 className="text-sm font-semibold text-foreground">
                  {s.title}
                </h3>
                <p className="text-xs text-default-500 mt-1">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Salas Showcase ── */}
        <section id="salas" className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
          <div className="rounded-3xl bg-[#1F1D2B] text-white p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-8 items-center">
            <div>
              <span className="inline-block text-[11px] font-semibold bg-primary/20 text-primary-300 px-3 py-1 rounded-full">
                Salas
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight mt-3 mb-2">
                Un código, todo el grupo adentro
              </h2>
              <p className="text-xs sm:text-sm text-white/70 mb-4">
                Programa cuándo abre y cuándo cierra tu sala.
              </p>

              <ul className="grid gap-2 text-xs sm:text-sm text-white/90 mb-6">
                <li className="flex items-center gap-2">
                  <LuCheck size={15} className="text-primary-300" />
                  Inicio y cierre automáticos
                </li>
                <li className="flex items-center gap-2">
                  <LuCheck size={15} className="text-primary-300" />
                  Máximo de intentos
                </li>
                <li className="flex items-center gap-2">
                  <LuCheck size={15} className="text-primary-300" />
                  Invitados sin cuenta
                </li>
              </ul>

              <Button
                as={NextLink}
                href="/auth/signUp"
                color="primary"
                radius="full"
                className="font-semibold text-white">
                Crear mi primera sala
              </Button>
            </div>

            <div className="rounded-2xl bg-content1 text-foreground p-5 border border-divider">
              <div className="flex items-center justify-between gap-2 mb-3">
                <strong className="text-sm font-bold">
                  Parcial de Historia
                </strong>
                <span className="text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 rounded-full">
                  Activa
                </span>
              </div>

              <span className="text-[11px] text-default-400">
                Código de la sala
              </span>
              <p className="text-2xl font-bold font-mono tracking-[0.28em] my-1">
                7 H Z 9 P E
              </p>

              <div className="rounded-xl border border-divider p-3 my-3">
                <div className="flex justify-between text-[11px] text-default-400">
                  <span>Vigencia</span>
                  <span className="text-primary font-medium">
                    Cierra en 59 días
                  </span>
                </div>
                <div className="h-1.5 bg-content2 rounded-full my-2 overflow-hidden">
                  <div className="w-[18%] h-full bg-primary rounded-full" />
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span>03 dic. · 17:36</span>
                  <span>04 feb. · 17:36</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-divider p-3">
                  <span className="text-[11px] text-default-500">
                    Participantes
                  </span>
                  <p className="text-xl font-bold mt-0.5">32</p>
                </div>
                <div className="rounded-xl border border-divider p-3">
                  <span className="text-[11px] text-default-500">
                    Precisión
                  </span>
                  <p className="text-xl font-bold mt-0.5">78%</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Explorar ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
          <span className="inline-block text-[11px] font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
            Explorar
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-2.5 mb-6">
            Practica con cuestionarios de la comunidad
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {exploreItems.map((item, idx) => {
              const approxMin = Math.max(1, Math.round((item.questions * 30) / 60));
              const href = item.id ? `/explore/${item.id}` : "/explore";
              return (
                <div
                  key={item.id || `${item.title}-${idx}`}
                  className="rounded-2xl border border-divider bg-content1 overflow-hidden flex flex-col">
                  <div
                    className="h-20 p-3 text-white flex flex-col justify-between"
                    style={{ background: item.color }}>
                    <span className="text-[11px] font-semibold bg-black/20 px-2.5 py-0.5 rounded-full self-start">
                      {item.tag}
                    </span>
                    <span className="text-[11px] font-semibold inline-flex items-center gap-1">
                      <LuClock size={12} />
                      {item.questions} preg. · {approxMin} min
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <h3 className="text-xs sm:text-sm font-bold leading-snug text-foreground line-clamp-2">
                      {item.title}
                    </h3>
                    <Button
                      as={NextLink}
                      href={href}
                      color="primary"
                      radius="full"
                      size="sm"
                      startContent={<LuPlay size={13} />}
                      className="self-start font-semibold text-white">
                      Jugar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="rounded-3xl bg-[#1F1D2B] text-white p-8 sm:p-10 text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
              Tu próximo cuestionario empieza aquí
            </h2>
            <p className="text-xs sm:text-sm text-white/75 mb-6">
              Crea tu cuenta gratis y abre tu primera sala en minutos.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button
                as={NextLink}
                href="/auth/signUp"
                color="primary"
                radius="full"
                className="font-semibold text-white">
                Crear cuenta gratis
              </Button>
              <Button
                as={NextLink}
                href="/explore"
                variant="bordered"
                radius="full"
                className="border-white/35 text-white font-semibold">
                Explorar cuestionarios
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-divider bg-content1">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-4 text-xs text-default-500">
          <strong className="text-sm text-foreground">Quizzify</strong>
          <div className="flex flex-wrap items-center gap-3">
            <a href="#funciones" className="hover:text-foreground">
              Funciones
            </a>
            <span>·</span>
            <a href="#salas" className="hover:text-foreground">
              Salas
            </a>
            <span>·</span>
            <NextLink href="/explore" className="hover:text-foreground">
              Explorar
            </NextLink>
            <span>·</span>
            <NextLink href="/auth/signIn" className="hover:text-foreground">
              Iniciar sesión
            </NextLink>
          </div>
          <span>© 2026 Quizzify</span>
        </div>
      </footer>
    </div>
  );
}
