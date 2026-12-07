import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Avatar,
  Button,
  Chip,
  Input,
  Select,
  SelectItem,
  Spinner,
} from "@heroui/react";
import {
  LuBookOpen,
  LuClock,
  LuCompass,
  LuPlay,
  LuSearch,
  LuSparkles,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import JoinRoomCard from "@components/joinRoomCard";
import Sidebar from "@components/sidebar";
import ThemeButton from "@components/themeButton";
import { getAllTest } from "@api/test";
import { TestBasicInfo, TopicItem } from "@/types/Test";
import { UserContext } from "@context/UserContext";
import { AuthContext } from "@context/AuthContext";

type SortOption = "recent" | "most_questions" | "least_questions" | "alpha";

const CARD_BANNER_GRADIENTS = [
  "bg-[linear-gradient(135deg,#B82E0E_0%,#FF653F_100%)]",
  "bg-[linear-gradient(135deg,#0F766E_0%,#14B8A6_100%)]",
  "bg-[linear-gradient(135deg,#4338CA_0%,#6366F1_100%)]",
  "bg-[linear-gradient(135deg,#BE123C_0%,#F43F5E_100%)]",
  "bg-[linear-gradient(135deg,#B45309_0%,#F59E0B_100%)]",
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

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

function isTestPublished(test: TestBasicInfo): boolean {
  const raw = test.isPublished ?? test.siPublished;
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") return raw.toLowerCase() === "true";
  if (typeof raw === "number") return raw === 1;
  if (test.status) return test.status === "published";
  return true;
}

export default function ExplorePage() {
  const [tests, setTests] = useState<TestBasicInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");

  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  useEffect(() => {
    refreshAuthContext();
  }, [refreshAuthContext]);

  const fetchTests = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllTest();
      const published = Array.isArray(data) ? data.filter(isTestPublished) : [];
      setTests(published);
    } catch {
      setTests([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const firstName = user?.fullName?.split(" ")[0] ?? "usuario";

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const t of tests) {
      for (const name of extractTopicNames(t.topics, t.topic)) {
        set.add(name);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tests]);

  const isFiltering = searchQuery.trim().length > 0 || selectedTopic !== "all";

  const filteredTests = useMemo(() => {
    const query = normalizeText(searchQuery);

    const matched = tests.filter((test) => {
      const topicNames = extractTopicNames(test.topics, test.topic);

      if (
        selectedTopic !== "all" &&
        !topicNames.some(
          (name) => normalizeText(name) === normalizeText(selectedTopic),
        )
      ) {
        return false;
      }

      if (!query) return true;

      return (
        normalizeText(test.title).includes(query) ||
        normalizeText(test.description).includes(query) ||
        topicNames.some((name) => normalizeText(name).includes(query))
      );
    });

    const sorted = [...matched];
    if (sortBy === "most_questions") {
      sorted.sort((a, b) => b.total - a.total);
    } else if (sortBy === "least_questions") {
      sorted.sort((a, b) => a.total - b.total);
    } else if (sortBy === "alpha") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }

    return sorted;
  }, [tests, searchQuery, selectedTopic, sortBy]);

  const featuredTest = useMemo(() => {
    if (tests.length === 0) return null;
    return [...tests].sort((a, b) => b.total - a.total)[0];
  }, [tests]);

  const recentTests = useMemo(() => tests.slice(0, 3), [tests]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedTopic("all");
    setSortBy("recent");
  };

  return (
    <>
      <Head>
        <title>Explorar | Quizzify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      <div
        lang="es"
        className="min-h-screen flex bg-background text-foreground">
        {isAuthenticated && <Sidebar onLogout={logout} />}

        <div className="flex-1 flex flex-col min-w-0">
          {/* ── Top bar ── */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-divider bg-background/80 backdrop-blur-lg px-4 sm:px-6 lg:px-8 py-3">
            <div
              className={`flex items-center gap-2 ${
                isAuthenticated ? "lg:hidden" : ""
              }`}>
              <Brain width={22} height={22} className="fill-primary" />
              <span className="text-lg font-bold text-foreground">
                Quizzify
              </span>
            </div>

            <div className="flex-1" />

            <div className="flex items-center gap-2">
              <ThemeButton />
              {isAuthenticated ? (
                <Avatar
                  name={firstName}
                  size="sm"
                  classNames={{
                    base: "bg-primary/15 text-primary font-semibold",
                  }}
                />
              ) : (
                <Button
                  as={NextLink}
                  href="/auth/signIn"
                  color="primary"
                  variant="flat"
                  radius="full"
                  size="sm"
                  className="font-semibold">
                  Iniciar sesión
                </Button>
              )}
            </div>
          </header>

          {/* ── Main Content ── */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            <div className="max-w-6xl mx-auto">
              {/* Title */}
              <div className="mb-6">
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                  Explorar
                </h1>
                <p className="mt-1 text-sm text-default-500">
                  Cuestionarios públicos creados en la plataforma. Juégalos para
                  repasar o ponerte a prueba.
                </p>
              </div>

              {/* Search & Filter Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-7">
                <Input
                  isClearable
                  startContent={
                    <LuSearch
                      size={16}
                      className="text-default-400"
                      aria-hidden="true"
                    />
                  }
                  placeholder="Busca por tema, título o etiqueta..."
                  variant="bordered"
                  radius="full"
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  onClear={() => setSearchQuery("")}
                  classNames={{
                    base: "flex-1",
                    inputWrapper:
                      "h-11 bg-content1 border-divider shadow-none data-[hover=true]:border-primary-300 group-data-[focus=true]:border-primary",
                    input: "text-sm",
                  }}
                />

                <Select
                  aria-label="Filtrar por etiqueta"
                  variant="bordered"
                  radius="full"
                  selectedKeys={[selectedTopic]}
                  onSelectionChange={(keys) => {
                    const key = Array.from(keys)[0] as string;
                    setSelectedTopic(key || "all");
                  }}
                  classNames={{
                    base: "w-full sm:w-52",
                    trigger:
                      "h-11 bg-content1 border-divider shadow-none data-[hover=true]:border-primary-300",
                    value: "text-sm text-foreground",
                  }}>
                  {[
                    <SelectItem key="all">Todas las etiquetas</SelectItem>,
                    ...availableTopics.map((topicName) => (
                      <SelectItem key={topicName}>{topicName}</SelectItem>
                    )),
                  ]}
                </Select>

                <Select
                  aria-label="Ordenar cuestionarios"
                  variant="bordered"
                  radius="full"
                  selectedKeys={[sortBy]}
                  onSelectionChange={(keys) => {
                    const key = Array.from(keys)[0] as SortOption;
                    if (key) setSortBy(key);
                  }}
                  classNames={{
                    base: "w-full sm:w-48",
                    trigger:
                      "h-11 bg-content1 border-divider shadow-none data-[hover=true]:border-primary-300",
                    value: "text-sm text-foreground",
                  }}>
                  <SelectItem key="recent">Más recientes</SelectItem>
                  <SelectItem key="most_questions">Más preguntas</SelectItem>
                  <SelectItem key="least_questions">Menos preguntas</SelectItem>
                  <SelectItem key="alpha">Alfabético (A–Z)</SelectItem>
                </Select>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-24 text-default-400 text-sm">
                  <Spinner size="md" color="primary" />
                  <span>Cargando cuestionarios públicos…</span>
                </div>
              ) : (
                <>
                  {/* ── Join Room (full-width compact row) ── */}
                  <div className="mb-5">
                    <JoinRoomCard horizontal />
                  </div>

                  {/* ── Featured + Recent (only when not actively filtering) ── */}
                  {!isFiltering && featuredTest && (
                    <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 mb-8">
                      {/* Featured Card */}
                      <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#1E1B2B_0%,#322E47_100%)] p-6 sm:p-7 text-white flex flex-col justify-between gap-6">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-primary/25 blur-3xl"
                        />

                        <div className="relative z-10 flex flex-col gap-3">
                          <div className="flex items-center gap-2">
                            <Chip
                              size="sm"
                              radius="full"
                              classNames={{
                                base: "bg-emerald-500/20",
                                content:
                                  "text-xs font-semibold text-emerald-300",
                              }}>
                              Destacado
                            </Chip>
                            <span className="text-xs text-white/65">
                              Recomendado para ti
                            </span>
                          </div>

                          <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
                            {featuredTest.title}
                          </h2>

                          {featuredTest.description && (
                            <p className="text-sm text-white/80 line-clamp-2 max-w-xl">
                              {featuredTest.description}
                            </p>
                          )}
                        </div>

                        <div className="relative z-10 flex flex-col gap-5">
                          <div className="flex flex-wrap gap-6 text-sm">
                            <div>
                              <p className="text-xl font-bold">
                                {featuredTest.total}
                              </p>
                              <p className="text-xs text-white/65">preguntas</p>
                            </div>
                            <div>
                              <p className="text-xl font-bold">
                                ~
                                {Math.max(
                                  1,
                                  Math.round((featuredTest.total * 30) / 60),
                                )}{" "}
                                min
                              </p>
                              <p className="text-xs text-white/65">
                                duración aprox.
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3">
                            <Button
                              as={NextLink}
                              href={`/test/${featuredTest.id}`}
                              color="primary"
                              radius="full"
                              startContent={<LuPlay size={14} />}
                              className="font-semibold text-white px-6">
                              Jugar ahora
                            </Button>
                            <Button
                              as={NextLink}
                              href={`/explore/${featuredTest.id}`}
                              variant="bordered"
                              radius="full"
                              className="border-white/25 text-white font-semibold px-6 hover:bg-white/10">
                              Ver detalles
                            </Button>
                          </div>
                        </div>
                      </div>

                      {/* Recently Published Card */}
                      <div className="rounded-2xl border border-divider bg-content1 p-5 sm:p-6 flex flex-col gap-4">
                        <div>
                          <h2 className="text-base font-bold text-foreground">
                            Recién publicados
                          </h2>
                          <p className="text-xs text-default-400 mt-0.5">
                            Lo último disponible para practicar.
                          </p>
                        </div>

                        <ul className="flex flex-col gap-2.5">
                          {recentTests.map((item, idx) => {
                            const itemTopics = extractTopicNames(
                              item.topics,
                              item.topic,
                            );
                            return (
                              <li key={item.id}>
                                <NextLink
                                  href={`/explore/${item.id}`}
                                  className="flex items-center gap-3 rounded-xl border border-divider bg-background/60 p-3 hover:border-primary/40 transition-colors">
                                  <span
                                    className={`flex items-center justify-center w-9 h-9 rounded-lg text-white shrink-0 ${
                                      CARD_BANNER_GRADIENTS[
                                        idx % CARD_BANNER_GRADIENTS.length
                                      ]
                                    }`}>
                                    <LuBookOpen size={16} />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-foreground truncate">
                                      {item.title}
                                    </p>
                                    <p className="text-xs text-default-400 truncate">
                                      {item.total}{" "}
                                      {item.total === 1
                                        ? "pregunta"
                                        : "preguntas"}
                                      {itemTopics[0]
                                        ? ` · ${itemTopics[0]}`
                                        : ""}
                                    </p>
                                  </div>
                                </NextLink>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* ── Section Title ── */}
                  <div className="mb-4">
                    <h2 className="text-lg font-bold text-foreground">
                      {isFiltering
                        ? "Resultados"
                        : "Todos los cuestionarios públicos"}
                    </h2>
                    <p className="text-xs text-default-400 mt-0.5">
                      {isFiltering && searchQuery.trim()
                        ? `${filteredTests.length} cuestionario${filteredTests.length === 1 ? "" : "s"} para "${searchQuery.trim()}"`
                        : `${filteredTests.length} cuestionario${filteredTests.length === 1 ? "" : "s"}`}
                    </p>
                  </div>

                  {/* ── Empty State or Cards Grid ── */}
                  {filteredTests.length === 0 ? (
                    <div className="rounded-2xl border border-divider bg-content1 py-16 px-6 flex flex-col items-center justify-center text-center gap-3">
                      <span className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/15 text-primary">
                        <LuCompass size={28} />
                      </span>
                      <h3 className="text-base font-bold text-foreground">
                        No hay cuestionarios con esos filtros
                      </h3>
                      <p className="text-xs sm:text-sm text-default-400 max-w-md">
                        Prueba con otra palabra o quita la categoría. También
                        puedes crear tu propio cuestionario.
                      </p>
                      <Button
                        variant="bordered"
                        radius="full"
                        onPress={handleClearFilters}
                        className="mt-1 border-primary/40 text-primary font-semibold px-6">
                        Quitar filtros
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredTests.map((test, idx) => {
                        const topicNames = extractTopicNames(
                          test.topics,
                          test.topic,
                        );
                        const displayTopics =
                          topicNames.length > 0 ? topicNames : ["General"];
                        const bannerClass =
                          CARD_BANNER_GRADIENTS[
                            idx % CARD_BANNER_GRADIENTS.length
                          ];
                        const approxMin = Math.max(
                          1,
                          Math.round((test.total * 30) / 60),
                        );

                        return (
                          <article
                            key={test.id}
                            className="group rounded-2xl border border-divider bg-content1 overflow-hidden shadow-sm hover:border-primary/40 transition-all flex flex-col">
                            {/* Colored Banner */}
                            <NextLink
                              href={`/explore/${test.id}`}
                              className={`relative p-4 text-white flex flex-col justify-between min-h-[108px] ${bannerClass}`}>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                  {displayTopics.map((tag) => (
                                    <span
                                      key={tag}
                                      className="inline-flex items-center rounded-full bg-black/20 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-medium text-white truncate max-w-[160px]">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                                <LuSparkles
                                  size={16}
                                  className="text-white/75 shrink-0 mt-0.5"
                                />
                              </div>

                              <p className="text-xs font-medium text-white/90 inline-flex items-center gap-1.5 pt-4">
                                <LuClock size={13} />
                                {test.total}{" "}
                                {test.total === 1 ? "pregunta" : "preguntas"} ·
                                ~{approxMin} min
                              </p>
                            </NextLink>

                            {/* Card Body */}
                            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                              <div>
                                <NextLink
                                  href={`/explore/${test.id}`}
                                  className="text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                                  {test.title}
                                </NextLink>
                                {test.description && (
                                  <p className="mt-1.5 text-xs text-default-500 line-clamp-2 leading-relaxed">
                                    {test.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center justify-end pt-2 border-t border-divider/60">
                                <Button
                                  as={NextLink}
                                  href={`/test/${test.id}`}
                                  size="sm"
                                  color="primary"
                                  radius="full"
                                  startContent={<LuPlay size={12} />}
                                  className="h-8 px-4 text-xs font-semibold text-white shrink-0">
                                  Jugar
                                </Button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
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
