import { useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import moment from "moment";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Avatar,
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Pagination,
  Spinner,
  useDisclosure,
} from "@heroui/react";
import {
  LuCheck,
  LuClock,
  LuEye,
  LuMoreVertical,
  LuPlay,
  LuSearch,
  LuX,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import JoinRoomCard from "@components/joinRoomCard";
import Sidebar from "@components/sidebar";
import ThemeButton from "@components/themeButton";
import { getPaginatedResumes } from "@api/resume";
import { Resume } from "@/types/Resume";
import { UserContext } from "@context/UserContext";
import { AuthContext } from "@context/AuthContext";

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const PAGE_LIMIT = 10;

export default function ResultsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);

  const router = useRouter();
  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  const {
    isOpen: isDetailOpen,
    onOpen: onDetailOpen,
    onOpenChange: onDetailOpenChange,
  } = useDisclosure();

  useEffect(() => {
    refreshAuthContext();
    const hasToken = !!window.localStorage.getItem("token");
    if (!hasToken) {
      router.push("/auth/signIn");
    }
  }, [router, refreshAuthContext]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchQuery.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    data: resumesResponse,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: [
      "resumes",
      {
        userId: user?._id,
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch,
      },
    ],
    queryFn: () =>
      getPaginatedResumes({
        userId: user!._id,
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch || undefined,
      }),
    enabled: Boolean(isAuthenticated && user?._id),
    placeholderData: keepPreviousData,
  });

  const resumes = useMemo(
    () => resumesResponse?.data ?? [],
    [resumesResponse?.data],
  );
  const totalPages = resumesResponse?.totalPages ?? 1;
  const currentPage = resumesResponse?.page ?? page;
  const totalResumes = resumesResponse?.total ?? resumes.length;

  const filteredResumes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return resumes;

    return resumes.filter((r) => {
      const title =
        typeof r.test !== "string" ? (r.test?.title ?? "") : "Cuestionario";
      const desc =
        typeof r.test !== "string" ? (r.test?.description ?? "") : "";
      return (
        title.toLowerCase().includes(query) ||
        desc.toLowerCase().includes(query)
      );
    });
  }, [resumes, searchQuery]);

  const firstName = user?.fullName?.split(" ")[0] ?? "usuario";

  const avgRating = useMemo(() => {
    if (resumes.length === 0) return "0.00";
    const total = resumes.reduce((sum, r) => sum + (r.rating ?? 0), 0);
    return (total / resumes.length).toFixed(2);
  }, [resumes]);

  const avgAccuracy = useMemo(() => {
    if (resumes.length === 0) return 0;
    const sum = resumes.reduce((acc, r) => {
      const total = r.answers?.length || 1;
      return acc + (r.correctAnswers / total) * 100;
    }, 0);
    return Math.round(sum / resumes.length);
  }, [resumes]);

  const avgTime = useMemo(() => {
    if (resumes.length === 0) return "0:00";
    const total = resumes.reduce((sum, r) => sum + (r.time ?? 0), 0);
    return formatDuration(total / resumes.length);
  }, [resumes]);

  const handleOpenDetail = (resume: Resume) => {
    setSelectedResume(resume);
    onDetailOpen();
  };

  if (!isAuthenticated) return null;

  return (
    <>
      <Head>
        <title>Mis resultados | Quizzify</title>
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
            <div className="mb-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                Mis resultados
              </h1>
              <p className="mt-1 text-sm text-default-500">
                {totalResumes > 0
                  ? `Has presentado ${totalResumes} cuestionario${totalResumes === 1 ? "" : "s"}.`
                  : "Aún no has presentado ningún cuestionario."}
              </p>
            </div>

            {/* Summary Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="flex flex-col gap-1 rounded-2xl border border-divider bg-content1 p-4 sm:p-5">
                <span className="text-xs text-default-500">
                  Cuestionarios presentados
                </span>
                <span className="text-2xl font-bold text-foreground">
                  {totalResumes}
                </span>
                <span className="text-xs text-default-400">Historial total</span>
              </div>

              <div className="flex flex-col gap-1 rounded-2xl border border-divider bg-content1 p-4 sm:p-5">
                <span className="text-xs text-default-500">Nota promedio</span>
                <span className="text-2xl font-bold text-foreground">
                  {avgRating}
                </span>
                <span className="text-xs text-default-400">Sobre 5.00</span>
              </div>

              <div className="flex flex-col gap-1 rounded-2xl border border-divider bg-content1 p-4 sm:p-5">
                <span className="text-xs text-default-500">
                  Precisión promedio
                </span>
                <span className="text-2xl font-bold text-foreground">
                  {avgAccuracy}%
                </span>
                <span className="text-xs text-default-400">
                  De tus respuestas
                </span>
              </div>

              <div className="flex flex-col gap-1 rounded-2xl border border-divider bg-content1 p-4 sm:p-5">
                <span className="text-xs text-default-500">
                  Tiempo promedio
                </span>
                <span className="text-2xl font-bold text-foreground">
                  {avgTime}
                </span>
                <span className="text-xs text-default-400">
                  Por cuestionario
                </span>
              </div>
            </div>

            {/* Join Room */}
            <div className="mb-4">
              <JoinRoomCard horizontal />
            </div>

            {/* Results Table */}
            <div className="rounded-2xl border border-divider bg-content1 overflow-hidden">
              <div className="flex flex-col gap-3 px-5 pt-5 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-foreground">
                    Historial de intentos
                  </h2>
                  {isFetching && !isLoading && (
                    <span className="text-xs text-default-400">
                      Actualizando…
                    </span>
                  )}
                </div>
                <Input
                  isClearable
                  startContent={
                    <LuSearch
                      size={16}
                      className="text-default-400"
                      aria-hidden="true"
                    />
                  }
                  placeholder="Buscar por cuestionario..."
                  variant="bordered"
                  radius="lg"
                  size="sm"
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  onClear={() => setSearchQuery("")}
                  classNames={{
                    base: "w-full sm:w-[30%]",
                    inputWrapper:
                      "h-9 bg-background border-divider shadow-none data-[hover=true]:border-primary-300",
                    input: "text-sm",
                  }}
                />
              </div>

              {/* Table header */}
              <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] gap-2 px-5 py-2 text-xs font-medium text-default-400 uppercase tracking-wider border-b border-divider">
                <span>Cuestionario</span>
                <span className="text-center">Aciertos</span>
                <span className="text-center">Tiempo</span>
                <span className="text-center">Nota</span>
                <span className="text-center">Fecha</span>
                <span className="text-right">Acciones</span>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-default-400 text-sm">
                  <Spinner size="sm" color="primary" />
                  <span>Cargando resultados…</span>
                </div>
              ) : filteredResumes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-default-400 text-sm gap-2">
                  <p>
                    {searchQuery.trim()
                      ? `No se encontraron resultados para "${searchQuery.trim()}".`
                      : "Todavía no has presentado cuestionarios."}
                  </p>
                  {!searchQuery.trim() && (
                    <Button
                      as={NextLink}
                      href="/"
                      size="sm"
                      color="primary"
                      variant="flat"
                      radius="full">
                      Explorar cuestionarios
                    </Button>
                  )}
                </div>
              ) : (
                <ul>
                  {filteredResumes.map((resume, idx) => {
                    const testObj =
                      typeof resume.test !== "string" ? resume.test : null;
                    const testId =
                      typeof resume.test === "string"
                        ? resume.test
                        : resume.test?._id;
                    const title = testObj?.title ?? "Cuestionario";
                    const total = resume.answers?.length ?? 0;

                    return (
                      <li
                        key={resume._id ?? `${testId}-${idx}`}
                        className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] gap-2 items-center px-5 py-3.5 border-b border-divider last:border-b-0 hover:bg-content2/50 transition-colors">
                        <div className="min-w-0">
                          <p className="text-sm font-normal text-foreground truncate">
                            {title}
                          </p>
                        </div>

                        <span className="text-sm text-center font-normal text-foreground">
                          {resume.correctAnswers} / {total}
                        </span>

                        <span className="text-sm text-center text-default-500 inline-flex items-center justify-center gap-1">
                          <LuClock size={13} />
                          {formatDuration(resume.time)}
                        </span>

                        <div className="flex justify-center">
                          <Chip
                            size="sm"
                            variant="flat"
                            radius="full"
                            classNames={{
                              base:
                                resume.rating >= 3
                                  ? "bg-emerald-500/15"
                                  : "bg-rose-500/15",
                              content:
                                resume.rating >= 3
                                  ? "text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                                  : "text-xs font-semibold text-rose-600 dark:text-rose-400",
                            }}>
                            {resume.rating.toFixed(2)}
                          </Chip>
                        </div>

                        <span className="text-xs text-center text-default-400">
                          {moment(resume.presentedAt).format("DD MMM YYYY")}
                        </span>

                        <div className="flex items-center justify-end">
                          <Dropdown placement="bottom-end">
                            <DropdownTrigger>
                              <Button
                                isIconOnly
                                size="sm"
                                variant="light"
                                radius="full"
                                aria-label={`Acciones de ${title}`}
                                className="text-default-500 hover:text-foreground">
                                <LuMoreVertical size={18} />
                              </Button>
                            </DropdownTrigger>
                            <DropdownMenu
                              aria-label="Acciones del resultado"
                              disabledKeys={!testId ? ["repeat"] : []}>
                              <DropdownItem
                                key="detail"
                                startContent={<LuEye size={15} />}
                                onPress={() => handleOpenDetail(resume)}>
                                Ver detalle
                              </DropdownItem>
                              <DropdownItem
                                key="repeat"
                                startContent={<LuPlay size={15} />}
                                onPress={() => {
                                  if (testId) router.push(`/test/${testId}`);
                                }}>
                                Repetir
                              </DropdownItem>
                            </DropdownMenu>
                          </Dropdown>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Pagination */}
              {!isLoading && totalResumes > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-divider">
                  <span className="text-xs text-default-400">
                    {totalResumes}{" "}
                    {totalResumes === 1 ? "resultado" : "resultados"} en total
                  </span>
                  <Pagination
                    size="sm"
                    radius="full"
                    color="primary"
                    showControls
                    page={currentPage}
                    total={Math.max(1, totalPages)}
                    onChange={setPage}
                    classNames={{
                      cursor: "text-white font-semibold",
                    }}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* ── Detail Modal ── */}
      <Modal
        isOpen={isDetailOpen}
        onOpenChange={onDetailOpenChange}
        size="lg"
        scrollBehavior="inside"
        backdrop="blur">
        <ModalContent>
          {(onClose) => {
            const testObj =
              selectedResume && typeof selectedResume.test !== "string"
                ? selectedResume.test
                : null;
            const modalQuestions = testObj?.questions ?? [];

            return (
              <>
                <ModalHeader className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-primary">
                    Detalle del resultado
                  </span>
                  <span className="text-lg font-bold text-foreground">
                    {testObj?.title ?? "Cuestionario"}
                  </span>
                </ModalHeader>

                <ModalBody className="gap-4">
                  {selectedResume && (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-divider bg-content2/50 p-3 text-center">
                          <p className="text-xs text-default-500">Aciertos</p>
                          <p className="text-base font-bold text-foreground">
                            {selectedResume.correctAnswers} /{" "}
                            {selectedResume.answers?.length ?? 0}
                          </p>
                        </div>
                        <div className="rounded-xl border border-divider bg-content2/50 p-3 text-center">
                          <p className="text-xs text-default-500">Nota</p>
                          <p className="text-base font-bold text-foreground">
                            {selectedResume.rating.toFixed(2)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-divider bg-content2/50 p-3 text-center">
                          <p className="text-xs text-default-500">Tiempo</p>
                          <p className="text-base font-bold text-foreground">
                            {formatDuration(selectedResume.time)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        {(selectedResume.answers ?? []).map((ans, idx) => {
                          const q =
                            modalQuestions.find(
                              (item) => item._id === ans.questionId,
                            ) ?? modalQuestions[idx];
                          return (
                            <div
                              key={`${ans.questionId}-${idx}`}
                              className="flex items-start gap-3 rounded-xl border border-divider p-3">
                              <span
                                className={`flex items-center justify-center w-6 h-6 rounded-full shrink-0 mt-0.5 ${
                                  ans.isCorrect
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                }`}>
                                {ans.isCorrect ? (
                                  <LuCheck size={13} />
                                ) : (
                                  <LuX size={13} />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-foreground">
                                  {idx + 1}.{" "}
                                  {q?.description ?? `Pregunta ${idx + 1}`}
                                </p>
                                {q?.explanation && (
                                  <p className="text-xs text-default-500 mt-1">
                                    {q.explanation}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </ModalBody>

                <ModalFooter>
                  <Button variant="light" onPress={onClose}>
                    Cerrar
                  </Button>
                </ModalFooter>
              </>
            );
          }}
        </ModalContent>
      </Modal>
    </>
  );
}
