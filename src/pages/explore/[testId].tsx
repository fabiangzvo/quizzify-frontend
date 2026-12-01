import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import moment from "moment";
import { Avatar, Button, Chip, Spinner } from "@heroui/react";
import {
  LuBookOpen,
  LuChevronLeft,
  LuCopy,
  LuLock,
  LuPlay,
  LuSparkles,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import Sidebar from "@components/sidebar";
import ThemeButton from "@components/themeButton";
import { getAllTest, getTestById, getTestDetails } from "@api/test";
import { getQuestionById } from "@api/question";
import { Question } from "@/types/Question";
import { TestBasicInfo, TestUnpopulated, TopicItem } from "@/types/Test";
import { UserContext } from "@context/UserContext";
import { AuthContext } from "@context/AuthContext";

const RELATED_BADGE_GRADIENTS = [
  "bg-[linear-gradient(135deg,#B82E0E_0%,#FF653F_100%)]",
  "bg-[linear-gradient(135deg,#0F766E_0%,#14B8A6_100%)]",
  "bg-[linear-gradient(135deg,#4338CA_0%,#6366F1_100%)]",
];

function extractTopicNames(
  topics?: Array<TopicItem>,
  topic?: string,
): string[] {
  if (Array.isArray(topics) && topics.length > 0) {
    return topics
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          return (
            item.name ??
            item.title ??
            item.label ??
            item.description ??
            ""
          ).trim();
        }
        return "";
      })
      .filter(Boolean);
  }

  if (typeof topic === "string" && topic.trim()) {
    return topic
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }

  return [];
}

function detectQuestionTypeLabel(q: Question): string {
  const opts = q.options ?? [];
  if (opts.length === 2) {
    const texts = opts.map((o) => o.description.trim().toLowerCase());
    if (texts.includes("verdadero") && texts.includes("falso")) {
      return "Verdadero / falso";
    }
  }
  return "Opción múltiple";
}

export default function ExploreDetailPage() {
  const router = useRouter();
  const testId =
    typeof router.query.testId === "string" ? router.query.testId : undefined;

  const [quiz, setQuiz] = useState<TestUnpopulated | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<Question[]>([]);
  const [relatedTests, setRelatedTests] = useState<TestBasicInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  useEffect(() => {
    refreshAuthContext();
    const hasToken = !!window.localStorage.getItem("token");
    if (!hasToken) {
      router.push("/auth/signIn");
    }
  }, [router, refreshAuthContext]);

  const fetchDetail = useCallback(async () => {
    if (!testId) return;
    setIsLoading(true);
    try {
      const [detailsResult, fullResult, allTestsResult] = await Promise.all([
        getTestDetails({ testId }).catch(() => null),
        getTestById({ testId }).catch(() => null),
        getAllTest().catch(() => [] as TestBasicInfo[]),
      ]);

      const merged: TestUnpopulated | null = detailsResult
        ? {
            ...detailsResult,
            questions: detailsResult.questions ?? fullResult?.questions ?? [],
          }
        : fullResult;

      setQuiz(merged);

      const questionIds = merged?.questions ?? [];
      const firstThreeIds = questionIds.slice(0, 3);

      if (firstThreeIds.length > 0) {
        const loaded = await Promise.all(
          firstThreeIds.map((item) =>
            typeof item === "string"
              ? getQuestionById({ questionId: item }).catch(() => null)
              : Promise.resolve(item as unknown as Question),
          ),
        );
        setPreviewQuestions(loaded.filter((q): q is Question => Boolean(q)));
      } else {
        setPreviewQuestions([]);
      }

      const others = Array.isArray(allTestsResult)
        ? allTestsResult.filter((t) => t.id !== testId).slice(0, 3)
        : [];
      setRelatedTests(others);
    } finally {
      setIsLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    if (router.isReady && isAuthenticated && testId) {
      fetchDetail();
    }
  }, [router.isReady, isAuthenticated, testId, fetchDetail]);

  const firstName = user?.fullName?.split(" ")[0] ?? "usuario";

  const topicNames = useMemo(
    () => (quiz ? extractTopicNames(quiz.topics, quiz.topic) : []),
    [quiz],
  );
  const primaryTopic = topicNames[0] ?? "General";

  const totalQuestions = quiz?.totalQuestions ?? quiz?.questions?.length ?? 0;
  const totalPoints = quiz?.totalPoints ?? totalQuestions * 1000;
  const totalTimeLimit = quiz?.totalTimeLimit ?? totalQuestions * 30;
  const approxMin = Math.max(1, Math.round(totalTimeLimit / 60));
  const remainingQuestions = Math.max(
    0,
    totalQuestions - previewQuestions.length,
  );

  if (!isAuthenticated) return null;

  return (
    <>
      <Head>
        <title>{quiz?.title || "Detalle del cuestionario"} | Quizzify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      <div
        lang="es"
        className="min-h-screen flex bg-background text-foreground">
        <Sidebar onLogout={logout} />

        <div className="flex-1 flex flex-col min-w-0">
          {/* ── Top bar ── */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-divider bg-background/80 backdrop-blur-lg px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex lg:hidden items-center gap-2">
              <Brain width={22} height={22} className="fill-primary" />
              <span className="text-lg font-bold text-foreground">
                Quizzify
              </span>
            </div>

            <div className="flex-1" />

            <div className="flex items-center gap-2">
              <ThemeButton />
              <Avatar
                name={firstName}
                size="sm"
                classNames={{
                  base: "bg-primary/15 text-primary font-semibold",
                }}
              />
            </div>
          </header>

          {/* ── Main Content ── */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            <div className="max-w-6xl mx-auto">
              {/* Breadcrumb */}
              <div className="flex items-center gap-2 text-xs sm:text-sm mb-5">
                <NextLink
                  href="/explore"
                  className="inline-flex items-center gap-1 text-primary font-medium hover:underline">
                  <LuChevronLeft size={16} />
                  Explorar
                </NextLink>
                <span className="text-default-400">/</span>
                <span className="text-default-500 truncate">
                  {quiz?.title || "Detalle"}
                </span>
              </div>

              {isLoading || !quiz ? (
                <div className="flex flex-col items-center justify-center py-24 gap-3">
                  <Spinner color="primary" size="lg" />
                  <p className="text-sm text-default-500">
                    Cargando detalle del cuestionario…
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
                  {/* ── Left Column: Detail + Questions Preview ── */}
                  <div className="flex flex-col gap-6">
                    {/* Detail Card */}
                    <div className="rounded-2xl border border-divider bg-content1 overflow-hidden shadow-sm">
                      {/* Colored Banner */}
                      <div className="relative p-6 min-h-[120px] flex items-start justify-between text-white bg-[linear-gradient(135deg,#B82E0E_0%,#D9411E_52%,#FF653F_100%)] dark:bg-[linear-gradient(135deg,#7A1D08_0%,#A82C10_52%,#D9411E_100%)]">
                        <span className="inline-flex items-center rounded-full bg-black/25 backdrop-blur-sm px-3 py-1 text-xs font-medium text-white">
                          {primaryTopic}
                        </span>
                        <LuSparkles size={20} className="text-white/75" />
                      </div>

                      <div className="p-6 flex flex-col gap-5">
                        <div>
                          <h1 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">
                            {quiz.title}
                          </h1>
                          {quiz.description && (
                            <p className="mt-2 text-sm sm:text-base text-default-500 leading-relaxed">
                              {quiz.description}
                            </p>
                          )}
                        </div>

                        {topicNames.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {topicNames.map((tag) => (
                              <Chip
                                key={tag}
                                size="sm"
                                variant="bordered"
                                classNames={{
                                  base: "border-divider bg-background/60",
                                  content: "text-xs text-default-600",
                                }}>
                                {tag}
                              </Chip>
                            ))}
                          </div>
                        )}

                        {/* Metrics */}
                        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                          <div className="rounded-xl border border-divider bg-background/60 p-3.5">
                            <p className="text-[11px] text-default-400">
                              Preguntas
                            </p>
                            <p className="text-lg font-bold text-foreground mt-0.5">
                              {totalQuestions}
                            </p>
                          </div>

                          <div className="rounded-xl border border-divider bg-background/60 p-3.5">
                            <p className="text-[11px] text-default-400">
                              Puntos totales
                            </p>
                            <p className="text-lg font-bold text-foreground mt-0.5">
                              {totalPoints.toLocaleString("en-US")}
                            </p>
                          </div>

                          <div className="rounded-xl border border-divider bg-background/60 p-3.5">
                            <p className="text-[11px] text-default-400">
                              Duración aprox.
                            </p>
                            <p className="text-lg font-bold text-foreground mt-0.5">
                              {approxMin} min
                            </p>
                          </div>

                          <div className="rounded-xl border border-divider bg-background/60 p-3.5">
                            <p className="text-[11px] text-default-400">
                              Creado
                            </p>
                            <p className="text-sm font-bold text-foreground mt-1">
                              {moment(quiz.createdAt).format("DD MMM YYYY")}
                            </p>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <Button
                            as={NextLink}
                            href={`/test/${quiz._id}`}
                            color="primary"
                            radius="full"
                            startContent={<LuPlay size={14} />}
                            className="h-10 px-6 font-semibold text-sm text-white shadow-sm">
                            Jugar ahora
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Questions Preview Card */}
                    <div className="rounded-2xl border border-divider bg-content1 p-6 shadow-sm flex flex-col gap-4">
                      <div>
                        <h2 className="text-base font-bold text-foreground">
                          Preguntas
                        </h2>
                        <p className="text-xs text-default-400 mt-0.5">
                          Vista previa de las primeras {previewQuestions.length}
                          . Las respuestas se muestran al jugar.
                        </p>
                      </div>

                      {previewQuestions.length === 0 ? (
                        <p className="text-sm text-default-400 py-4">
                          No hay preguntas disponibles para previsualizar.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2.5">
                          {previewQuestions.map((q, idx) => (
                            <li
                              key={q._id ?? idx}
                              className="flex items-start gap-3 rounded-xl border border-divider bg-background/60 p-3.5">
                              <span className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/15 text-primary text-xs font-bold shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-medium text-default-400">
                                  {detectQuestionTypeLabel(q)}
                                </p>
                                <p className="text-sm font-medium text-foreground mt-0.5">
                                  {q.description}
                                </p>
                              </div>
                            </li>
                          ))}

                          {remainingQuestions > 0 && (
                            <li className="flex items-center gap-3 rounded-xl border border-dashed border-divider bg-content2/40 p-3.5">
                              <span className="flex items-center justify-center w-6 h-6 rounded-md bg-default-200/60 dark:bg-default-100/20 text-default-500 shrink-0">
                                <LuLock size={13} />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-foreground">
                                  {remainingQuestions}{" "}
                                  {remainingQuestions === 1
                                    ? "pregunta más"
                                    : "preguntas más"}
                                </p>
                                <p className="text-[11px] text-default-400">
                                  Juega el cuestionario para ver el resto.
                                </p>
                              </div>
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* ── Right Column: Related Quizzes ── */}
                  <aside className="flex flex-col gap-5">
                    <div className="rounded-2xl border border-divider bg-content1 p-5 shadow-sm flex flex-col gap-4">
                      <h2 className="text-base font-bold text-foreground">
                        También te puede interesar
                      </h2>

                      {relatedTests.length === 0 ? (
                        <p className="text-xs text-default-400">
                          No hay otros cuestionarios disponibles por ahora.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2.5">
                          {relatedTests.map((item, idx) => (
                            <li key={item.id}>
                              <NextLink
                                href={`/explore/${item.id}`}
                                className="flex items-center gap-3 rounded-xl border border-divider bg-background/60 p-3 hover:border-primary/40 transition-colors">
                                <span
                                  className={`flex items-center justify-center w-9 h-9 rounded-lg text-white shrink-0 ${
                                    RELATED_BADGE_GRADIENTS[
                                      idx % RELATED_BADGE_GRADIENTS.length
                                    ]
                                  }`}>
                                  <LuBookOpen size={16} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-foreground truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-xs text-default-400">
                                    {item.total}{" "}
                                    {item.total === 1
                                      ? "pregunta"
                                      : "preguntas"}
                                  </p>
                                </div>
                              </NextLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </aside>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
