"use client";

import * as React from "react";

import {
    isAnswerCorrect,
    getExpectedGravityAnswer,
    getTermKey,
} from "../_lib/gravity-utils";
import type { GravityChallenge } from "../_lib/gravity-utils";
import type { FallingTerm } from "../_lib/gravity-utils";
import type { VocabTerm } from "@/lib/types/vocab";
import { syncSrsReviewBestEffort } from "@/lib/storage-sync";
import type { SrsPromptType } from "@/lib/types/srs";

type AnswerHandlerInputs = {
    fallingTerms: FallingTerm[];
    setFallingTerms: React.Dispatch<React.SetStateAction<FallingTerm[]>>;
    answer: string;
    setAnswer: React.Dispatch<React.SetStateAction<string>>;
    isGameOver: boolean;
    isLoading: boolean;
    isCorrectionModalOpen: boolean;
    showReadingHint: boolean;
    correctionInput: string;
    remainingQueue: string[];
    activeTerms: VocabTerm[];
    isSrsMode: boolean;
    onSrsAnswer: (term: VocabTerm, isCorrect: boolean) => void;
    getReviewPromptType: (term: VocabTerm) => SrsPromptType;
    spawnTerm: (queue: string[], sourceTerms: VocabTerm[]) => void;
    setScore: React.Dispatch<React.SetStateAction<number>>;
    updateTermScore: (
        term: VocabTerm,
        action: "correct" | "wrong",
        shouldIncrement: boolean,
    ) => void;
    termWrongCounts: Record<string, number>;
    setTermWrongCounts: React.Dispatch<React.SetStateAction<Record<string, number>>>;
    setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
    setGameOverMessage: React.Dispatch<React.SetStateAction<string>>;
    setIsCorrectionModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setCorrectionInput: React.Dispatch<React.SetStateAction<string>>;
    setCorrectionError: React.Dispatch<React.SetStateAction<string>>;
    toast: (payload: {
        title: string;
        description: string;
        duration: number;
        variant: "success" | "destructive" | "default";
    }) => void;
    correctionTerm: VocabTerm | null;
    setCorrectionTerm: React.Dispatch<React.SetStateAction<VocabTerm | null>>;
    correctionChallenge: GravityChallenge | null;
    setCorrectionChallenge: React.Dispatch<
        React.SetStateAction<GravityChallenge | null>
    >;
};

export function useGravityAnswerHandlers({
    fallingTerms,
    setFallingTerms,
    answer,
    setAnswer,
    isGameOver,
    isLoading,
    isCorrectionModalOpen,
    showReadingHint,
    correctionInput,
    remainingQueue,
    activeTerms,
    isSrsMode,
    onSrsAnswer,
    getReviewPromptType,
    spawnTerm,
    setScore,
    updateTermScore,
    termWrongCounts,
    setTermWrongCounts,
    setIsGameOver,
    setGameOverMessage,
    setIsCorrectionModalOpen,
    setCorrectionInput,
    setCorrectionError,
    toast,
    correctionTerm,
    setCorrectionTerm,
    correctionChallenge,
    setCorrectionChallenge,
}: AnswerHandlerInputs) {
    const handleWrongAttempt = React.useCallback(
        (falling: FallingTerm) => {
            const { term, challenge } = falling;

            if (isSrsMode) {
                onSrsAnswer(term, false);
                setCorrectionTerm(term);
                setCorrectionChallenge(challenge);
                setIsCorrectionModalOpen(true);
                setCorrectionInput(answer);
                setCorrectionError("");
                return;
            }

            const termKey = getTermKey(term);
            const previousCount = termWrongCounts[termKey] ?? 0;
            const nextCount = previousCount + 1;

            setTermWrongCounts((prev) => ({
                ...prev,
                [termKey]: (prev[termKey] ?? 0) + 1,
            }));

            if (nextCount >= 2) {
                void syncSrsReviewBestEffort(
                    term,
                    "again",
                    getReviewPromptType(term),
                );
                setCorrectionTerm(term);
                setCorrectionChallenge(challenge);
                setIsCorrectionModalOpen(true);
                setCorrectionInput(answer);
                setCorrectionError("");
                setIsGameOver(true);
                setGameOverMessage(
                    `Game over. "${term.japanese}" was missed twice.`,
                );
                return;
            }

            void syncSrsReviewBestEffort(
                term,
                "again",
                getReviewPromptType(term),
            );
            setCorrectionTerm(term);
            setCorrectionChallenge(challenge);
            setIsCorrectionModalOpen(true);
            setCorrectionInput(answer);
            setCorrectionError("");
        },
        [
            answer,
            setCorrectionError,
            setCorrectionInput,
            setGameOverMessage,
            setIsCorrectionModalOpen,
            setIsGameOver,
            setTermWrongCounts,
            setCorrectionTerm,
            setCorrectionChallenge,
            termWrongCounts,
            isSrsMode,
            onSrsAnswer,
            getReviewPromptType,
        ],
    );

    const applyCorrectAnswers = React.useCallback(
        (matches: FallingTerm[]) => {
            const matchedIds = new Set(matches.map((match) => match.id));
            setFallingTerms((prev) =>
                prev.filter((term) => !matchedIds.has(term.id)),
            );
            matches.forEach((match) => {
                if (isSrsMode) {
                    onSrsAnswer(match.term, true);
                    return;
                }

                updateTermScore(match.term, "correct", !showReadingHint);
                void syncSrsReviewBestEffort(
                    match.term,
                    showReadingHint ? "hard" : "good",
                    getReviewPromptType(match.term),
                );
            });
            setScore((prev) => prev + matches.length);
            setAnswer("");
            let toastDescription = `${matches.length} matching terms cleared.`;
            if (matches.length === 1) {
                const singleMatch = matches[0]!;
                toastDescription = `${singleMatch.term.english_definition} = ${singleMatch.term.japanese}`;
            }
            toast({
                title: "Correct",
                description: toastDescription,
                duration: 1600,
                variant: "success",
            });
        },
        [
            setFallingTerms,
            updateTermScore,
            showReadingHint,
            isSrsMode,
            onSrsAnswer,
            getReviewPromptType,
            setScore,
            setAnswer,
            toast,
        ],
    );

    const checkAndClearMatches = React.useCallback(
        (currentAnswer: string): boolean => {
            if (
                fallingTerms.length === 0 ||
                isGameOver ||
                isLoading ||
                isCorrectionModalOpen ||
                !currentAnswer.trim()
            ) {
                return false;
            }

            const matches = fallingTerms.filter((falling) => {
                const expected = getExpectedGravityAnswer(
                    falling.term,
                    falling.challenge,
                );
                return isAnswerCorrect(currentAnswer, expected);
            });

            if (matches.length === 0) {
                return false;
            }

            applyCorrectAnswers(matches);
            return true;
        },
        [
            fallingTerms,
            isGameOver,
            isLoading,
            isCorrectionModalOpen,
            applyCorrectAnswers,
        ],
    );

    const handleStarChoice = React.useCallback(
        (falling: FallingTerm, choice: string) => {
            if (
                isGameOver ||
                isLoading ||
                isCorrectionModalOpen ||
                !fallingTerms.some((term) => term.id === falling.id)
            ) {
                return;
            }

            const expected = getExpectedGravityAnswer(
                falling.term,
                falling.challenge,
            );
            if (isAnswerCorrect(choice, expected)) {
                applyCorrectAnswers([falling]);
                return;
            }

            toast({
                title: "Incorrect",
                description: "Try again.",
                duration: 1600,
                variant: "destructive",
            });
        },
        [
            isGameOver,
            isLoading,
            isCorrectionModalOpen,
            fallingTerms,
            applyCorrectAnswers,
            toast,
        ],
    );

    React.useEffect(() => {
        if (answer.trim()) {
            checkAndClearMatches(answer);
        }
    }, [answer, checkAndClearMatches]);

    React.useEffect(() => {
        if (!correctionTerm || !correctionInput.trim()) {
            return;
        }

        const expected = getExpectedGravityAnswer(
            correctionTerm,
            correctionChallenge ?? undefined,
        );
        if (isAnswerCorrect(correctionInput, expected)) {
            setIsCorrectionModalOpen(false);
            setCorrectionInput("");
            setCorrectionError("");
            setAnswer("");
            setCorrectionTerm(null);
            setCorrectionChallenge(null);
            if (isGameOver) {
                return;
            }
            spawnTerm(remainingQueue, activeTerms);
        }
    }, [
        correctionInput,
        correctionTerm,
        correctionChallenge,
        isGameOver,
        remainingQueue,
        activeTerms,
        spawnTerm,
        setIsCorrectionModalOpen,
        setCorrectionInput,
        setCorrectionError,
        setAnswer,
        setCorrectionTerm,
        setCorrectionChallenge,
    ]);


    const handleSubmit = React.useCallback(
        (event: React.FormEvent) => {
            event.preventDefault();

            if (!answer.trim()) {
                return;
            }

            const didMatch = checkAndClearMatches(answer);
            if (didMatch) {
                return;
            }

            toast({
                title: "Incorrect",
                description: "Try again.",
                duration: 800,
                variant: "destructive",
            });
            setAnswer("");
        },
        [
            answer,
            checkAndClearMatches,
            toast,
            setAnswer,
        ],
    );


    const handleCorrectionSubmit = React.useCallback(
        (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();

            if (!correctionTerm) {
                return;
            }

            const expected = getExpectedGravityAnswer(
                correctionTerm,
                correctionChallenge ?? undefined,
            );
            if (isAnswerCorrect(correctionInput, expected)) {
                setIsCorrectionModalOpen(false);
                setCorrectionInput("");
                setCorrectionError("");
                setAnswer("");
                setCorrectionTerm(null);
                setCorrectionChallenge(null);
                if (isGameOver) {
                    return;
                }
                spawnTerm(remainingQueue, activeTerms);
                return;
            }

            setCorrectionError("That is not the correct answer yet.");
        },
        [
            correctionTerm,
            correctionChallenge,
            correctionInput,
            isGameOver,
            remainingQueue,
            spawnTerm,
            activeTerms,
            setIsCorrectionModalOpen,
            setCorrectionInput,
            setCorrectionError,
            setAnswer,
            setCorrectionTerm,
            setCorrectionChallenge,
        ],
    );

    return {
        handleWrongAttempt,
        handleSubmit,
        handleCorrectionSubmit,
        handleStarChoice,
    };
}
