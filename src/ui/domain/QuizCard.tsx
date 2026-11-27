"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, X, ArrowRight, HelpCircle, BookOpen, ExternalLink } from "lucide-react";
import { Button } from "../primitives/Button";

export interface QuestionOption {
  id: string;
  key: string; // 'A' | 'B' | 'C' | 'D'
  text: string;
}

export interface QuizQuestionData {
  id: string;
  questionIndex: number;
  totalQuestions: number;
  text: string;
  options: QuestionOption[];
  correctOptionKey?: string | null;
  explanation?: string | null;
  sourceRefs?: Array<{ material_id: string; page?: number; quote?: string }>;
}

interface QuizCardProps {
  question: QuizQuestionData;
  onAnswerSubmit: (selectedKey: string) => Promise<{
    isCorrect: boolean;
    correctOptionKey: string;
    explanation: string;
    sourceRefs?: Array<{ material_id: string; page?: number; quote?: string }>;
  }>;
  onNext: () => void;
  isLastQuestion: boolean;
}

export function QuizCard({
  question,
  onAnswerSubmit,
  onNext,
  isLastQuestion,
}: QuizCardProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctKey: string;
    explanation: string;
    sourceRefs: Array<{ material_id: string; page?: number; quote?: string }>;
  } | null>(null);

  const handleOptionClick = (key: string) => {
    if (submitted) return;
    setSelectedKey(key);
  };

  const handleSubmit = async () => {
    if (!selectedKey || submitted || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onAnswerSubmit(selectedKey);
      setFeedback({
        isCorrect: res.isCorrect,
        correctKey: res.correctOptionKey,
        explanation: res.explanation,
        sourceRefs: res.sourceRefs || [],
      });
      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Jawaban belum dapat dikirim. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cari objek opsi untuk pilihan pengguna dan kunci jawaban
  const selectedOption = question.options.find(
    (o) => o.key.toUpperCase() === selectedKey?.toUpperCase()
  );
  const correctOption = question.options.find(
    (o) => o.key.toUpperCase() === feedback?.correctKey?.toUpperCase()
  );

  const progressPercent = Math.round(
    (question.questionIndex / question.totalQuestions) * 100
  );

  return (
    <div
      data-ai-entity="quiz"
      data-ai-id={question.id}
      className="max-w-2xl mx-auto p-6 sm:p-7 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] space-y-6 shadow-xs"
    >
      {/* Header Nomor Soal & Progres */}
      <div className="space-y-2 pb-3 border-b border-[var(--garis)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--r-pil)] bg-[var(--tosca)]/10 text-[var(--tosca)] font-bold text-xs uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" />
              Soal {question.questionIndex} dari {question.totalQuestions}
            </span>
          </div>
          <span className="text-xs text-[var(--tinta-redup)] font-medium tabular-nums px-2.5 py-0.5 rounded-[var(--r-pil)] bg-[var(--kertas)] border border-[var(--garis)]">
            Latihan Mandiri
          </span>
        </div>
        {/* Garis Progres Soal */}
        <div className="w-full h-1 bg-[var(--kertas)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--tosca)] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Teks Pertanyaan Utama */}
      <div className="space-y-1">
        <h2 className="text-base sm:text-lg font-bold text-[var(--tinta)] leading-snug">
          {question.text}
        </h2>
      </div>

      {/* Pilihan Jawaban A, B, C, D */}
      <div className="space-y-3">
        {question.options.map((opt) => {
          const isSelected = selectedKey?.toUpperCase() === opt.key.toUpperCase();
          const isCorrectOption =
            feedback &&
            feedback.correctKey?.toUpperCase() === opt.key.toUpperCase();
          const isSelectedWrong =
            submitted && isSelected && !feedback?.isCorrect;

          let containerClass =
            "border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--tinta-redup)]/60 hover:bg-[var(--kertas)]/40";
          let letterBadgeClass =
            "bg-[var(--kertas)] text-[var(--tinta)] border border-[var(--garis)]";

          if (submitted) {
            if (isCorrectOption) {
              containerClass =
                "border-[var(--tosca)] bg-[var(--tosca)]/8 ring-1.5 ring-[var(--tosca)] shadow-xs";
              letterBadgeClass = "bg-[var(--tosca)] text-white border-transparent";
            } else if (isSelectedWrong) {
              containerClass =
                "border-[var(--bahaya)] bg-[var(--bahaya)]/8 ring-1.5 ring-[var(--bahaya)]/40 shadow-xs";
              letterBadgeClass = "bg-[var(--bahaya)] text-white border-transparent";
            } else {
              containerClass =
                "border-[var(--garis)] bg-[var(--halaman)] opacity-45";
              letterBadgeClass =
                "bg-[var(--kertas)] text-[var(--tinta-redup)] border border-[var(--garis)]";
            }
          } else if (isSelected) {
            containerClass =
              "border-[var(--biru-tinta)] bg-[var(--biru-tinta)]/5 ring-1 ring-[var(--biru-tinta)] shadow-xs";
            letterBadgeClass =
              "bg-[var(--biru-tinta)] text-white border-transparent";
          }

          return (
            <button
              key={opt.id || opt.key}
              type="button"
              disabled={submitted}
              onClick={() => handleOptionClick(opt.key)}
              className={`w-full p-4 rounded-[var(--r-kontrol)] border text-left transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer ${containerClass}`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-[var(--r-kontrol)] flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${letterBadgeClass}`}
                >
                  {opt.key}
                </span>
                <span className="text-xs sm:text-sm font-medium text-[var(--tinta)] leading-relaxed">
                  {opt.text}
                </span>
              </div>

              {/* Lencana Status Opsi Setelah Submit */}
              <div className="shrink-0 flex items-center gap-2">
                {submitted && isCorrectOption && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--tosca)] bg-[var(--tosca)]/15 border border-[var(--tosca)]/30 px-2.5 py-1 rounded-[var(--r-pil)]">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    {isSelected ? "Jawaban Anda Tepat" : "Kunci Jawaban"}
                  </span>
                )}
                {submitted && isSelectedWrong && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--bahaya)] bg-[var(--bahaya)]/15 border border-[var(--bahaya)]/30 px-2.5 py-1 rounded-[var(--r-pil)]">
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                    Pilihan Anda
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Galat Pengiriman Jawaban */}
      {submitError && (
        <p role="alert" className="text-xs text-[var(--bahaya)] font-medium">
          {submitError}
        </p>
      )}

      {/* Panel Umpan Balik Langsung & Pembahasan */}
      {submitted && feedback && (
        <div
          className={`rounded-[var(--r-kontrol)] border bg-[var(--kertas)] overflow-hidden shadow-xs space-y-4 p-4 sm:p-5 transition-all duration-300 ${
            feedback.isCorrect
              ? "border-l-4 border-l-[var(--tosca)] border-t border-r border-b border-[var(--garis)]"
              : "border-l-4 border-l-[var(--bahaya)] border-t border-r border-b border-[var(--garis)]"
          }`}
        >
          {/* Baris Judul Status Umpan Balik */}
          <div className="flex items-center gap-3">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                feedback.isCorrect
                  ? "bg-[var(--tosca)]/15 text-[var(--tosca)]"
                  : "bg-[var(--bahaya)]/15 text-[var(--bahaya)]"
              }`}
            >
              {feedback.isCorrect ? (
                <Check className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <X className="w-4 h-4 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--tinta)] leading-tight">
                {feedback.isCorrect
                  ? "Luar Biasa, Jawaban Anda Tepat!"
                  : "Jawaban Belum Tepat"}
              </h3>
              <p className="text-xs text-[var(--tinta-redup)] mt-0.5">
                {feedback.isCorrect
                  ? "Pemahaman Anda mengenai konsep ini sudah tepat."
                  : "Mari pelajari perbandingan jawaban dan pembahasan materi berikut."}
              </p>
            </div>
          </div>

          {/* Kotak Perbandingan Jawaban (Khusus jika Salah) */}
          {!feedback.isCorrect && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* Pilihan Pengguna yang Salah */}
              <div className="p-3 rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/25 bg-[var(--bahaya)]/5 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-[var(--bahaya)] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <X className="w-3 h-3 stroke-[3]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--bahaya)]">
                      Pilihan Anda
                    </span>
                    <span className="text-xs font-bold text-[var(--tinta)]">
                      (Opsi {selectedOption?.key || "-"})
                    </span>
                  </div>
                  <p className="text-xs text-[var(--tinta)] font-medium mt-1 leading-snug line-clamp-2">
                    {selectedOption?.text || "Tidak ada pilihan terpilih"}
                  </p>
                </div>
              </div>

              {/* Kunci Jawaban yang Benar */}
              <div className="p-3 rounded-[var(--r-kontrol)] border border-[var(--tosca)]/25 bg-[var(--tosca)]/5 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-[var(--tosca)] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tosca)]">
                      Kunci Jawaban Benar
                    </span>
                    <span className="text-xs font-bold text-[var(--tinta)]">
                      (Opsi {correctOption?.key || feedback.correctKey.toUpperCase()})
                    </span>
                  </div>
                  <p className="text-xs text-[var(--tinta)] font-medium mt-1 leading-snug line-clamp-2">
                    {correctOption?.text || "Kunci jawaban telah tercatat di modul"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Konfirmasi Jawaban Benar (Jika Betul) */}
          {feedback.isCorrect && correctOption && (
            <div className="p-3 rounded-[var(--r-kontrol)] border border-[var(--tosca)]/25 bg-[var(--tosca)]/5 flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[var(--tosca)] text-white flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tosca)]">
                    Kunci Jawaban Terverifikasi
                  </span>
                  <span className="text-xs font-bold text-[var(--tinta)]">
                    (Opsi {correctOption.key})
                  </span>
                </div>
                <p className="text-xs text-[var(--tinta)] font-medium mt-0.5 leading-snug">
                  {correctOption.text}
                </p>
              </div>
            </div>
          )}

          {/* Pembahasan & Penjelasan Konsep */}
          {feedback.explanation && (
            <div className="p-3.5 bg-[var(--halaman)] rounded-[var(--r-kontrol)] border border-[var(--garis)] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--tosca)] uppercase tracking-wider">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Pembahasan & Konsep</span>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--tinta)]">
                {feedback.explanation}
              </p>
            </div>
          )}

          {/* Rujukan Materi Sumber */}
          {feedback.sourceRefs.length > 0 && (
            <div className="p-3.5 bg-[var(--halaman)] rounded-[var(--r-kontrol)] border border-[var(--garis)] space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--tinta-redup)] uppercase tracking-wider">
                <ExternalLink className="w-3 h-3 text-[var(--biru-tinta)]" />
                <span>Rujukan Materi Pelajaran</span>
              </div>
              <div className="space-y-2">
                {feedback.sourceRefs.map((ref, index) => (
                  <div
                    key={`${ref.material_id}-${index}`}
                    className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/pustaka/${ref.material_id}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-xs text-[var(--biru-tinta)] hover:underline"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Buka Modul Referensi #{index + 1}</span>
                      </Link>
                      {ref.page && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta-redup)]">
                          Halaman {ref.page}
                        </span>
                      )}
                    </div>
                    {ref.quote && (
                      <p className="text-xs italic text-[var(--tinta-redup)] pl-2 border-l-2 border-[var(--tosca)] mt-1">
                        &ldquo;{ref.quote}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bar Tombol Aksi */}
      <div className="pt-3 border-t border-[var(--garis)] flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--tinta-redup)]">
          {submitted
            ? "Umpan balik tersimpan"
            : "Pilih salah satu jawaban yang paling tepat"}
        </span>

        {!submitted ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!selectedKey || isSubmitting}
            onClick={handleSubmit}
          >
            {isSubmitting ? "Memeriksa..." : "Kirim Jawaban"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onNext}
            className="inline-flex items-center gap-1.5"
          >
            {isLastQuestion ? "Lihat Hasil Akhir" : "Soal Berikutnya"}
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        )}
      </div>
    </div>
  );
}
