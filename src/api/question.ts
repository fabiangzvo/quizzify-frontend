import { Question } from "@/types/Question";

import api from "./quizzifyApi";

interface QuestionByIdProps {
  questionId: string;
  roomCode?: string;
}

export async function getQuestionById(
  props: QuestionByIdProps,
): Promise<Question> {
  const { questionId, roomCode } = props;

  const response = await api.get<Question>(`/question/${questionId}`, {
    params: roomCode ? { roomCode } : undefined,
  });

  return response.data;
}
