import { useState, useEffect, useContext } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { Spinner } from "@heroui/react";

import { TestUnpopulated } from "@/types/Test";
import { joinRoomByCode } from "@api/room";
import { getTestById, getTestDetails } from "@api/test";
import Quiz from "@components/quiz";
import QuizDescription from "@components/quizDescription";
import { AuthContext } from "@context/AuthContext";
import { useGuestRoomStore } from "@/store/useGuestRoomStore";

function TestPage(): JSX.Element | null {
  const [confirmPlay, setConfirmPlay] = useState(false);
  const [quizKey, setQuizKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [quiz, setQuiz] = useState<TestUnpopulated>();
  const [roomMaxAttempts, setRoomMaxAttempts] = useState<
    number | null | undefined
  >(undefined);
  const [roomAttemptsUsed, setRoomAttemptsUsed] = useState(0);

  const router = useRouter();
  const { refreshAuthContext, isAuthenticated } = useContext(AuthContext);

  const guestName = useGuestRoomStore((state) => state.guestName);

  const roomId =
    typeof router.query.roomId === "string" ? router.query.roomId : undefined;
  const roomCode =
    typeof router.query.roomCode === "string"
      ? router.query.roomCode
      : undefined;
  const isRoomEntry = Boolean(roomId || roomCode);

  useEffect(() => {
    refreshAuthContext();
    if (!router.isReady) return;
    const hasToken = !!window.localStorage.getItem("token");
    if (!hasToken && !isRoomEntry) {
      router.push("/auth/signIn");
    }
  }, [router, refreshAuthContext, isRoomEntry]);

  useEffect(() => {
    async function getInitialData() {
      const { testId = "" } = router.query;
      if (!testId || typeof testId !== "string") return;

      setIsLoading(true);
      try {
        const [testInfo, roomRes] = await Promise.all([
          getTestDetails({
            testId,
            roomCode: !isAuthenticated ? roomCode : undefined,
          }),
          roomCode ? joinRoomByCode(roomCode).catch(() => null) : Promise.resolve(null),
        ]);
        setQuiz(testInfo);
        if (roomRes && roomRes.status === 200 && roomRes.data) {
          setRoomMaxAttempts(roomRes.data.maxAttempts ?? null);
          setRoomAttemptsUsed(roomRes.data.attemptsUsed ?? 0);
        }
      } finally {
        setIsLoading(false);
      }
    }

    if (router.isReady && (isAuthenticated || isRoomEntry)) {
      getInitialData();
    }
  }, [router.isReady, router.query, isAuthenticated, isRoomEntry, roomCode]);

  const handleConfirmPlay = async (shouldPlay: boolean) => {
    if (!shouldPlay || !quiz) {
      setConfirmPlay(false);
      return;
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      setIsLoading(true);
      try {
        const fullTest = await getTestById({
          testId: quiz._id,
          roomCode: !isAuthenticated ? roomCode : undefined,
        });
        setQuiz((prev) =>
          prev
            ? { ...prev, questions: fullTest.questions ?? [] }
            : fullTest,
        );
      } finally {
        setIsLoading(false);
      }
    }

    setConfirmPlay(true);
  };

  if (!isAuthenticated && !isRoomEntry) return null;

  if (isLoading || !quiz) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-foreground">
        <Spinner color="primary" size="lg" />
        <p className="text-sm text-default-500">Cargando cuestionario...</p>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>{quiz.title} | Quizzify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      {confirmPlay ? (
        <Quiz
          key={quizKey}
          testId={quiz._id}
          items={quiz.questions}
          quizTitle={quiz.title}
          roomId={roomId}
          roomCode={!isAuthenticated ? roomCode : undefined}
          participantName={!isAuthenticated ? guestName || undefined : undefined}
          maxAttempts={roomMaxAttempts}
          initialAttemptsUsed={roomAttemptsUsed}
          onRetry={() => {
            if (isAuthenticated) {
              setRoomAttemptsUsed((prev) => prev + 1);
            }
            setQuizKey((prev) => prev + 1);
          }}
          onExit={() => setConfirmPlay(false)}
        />
      ) : (
        <QuizDescription {...quiz} onConfirm={handleConfirmPlay} />
      )}
    </>
  );
}

export default TestPage;
