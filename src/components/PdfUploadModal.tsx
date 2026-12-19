import React, { useRef, useState } from 'react';
import { AlertCircle, FileUp, Loader2, X } from 'lucide-react';
import type { ParsedAssignmentPayload } from '../types';
import { getTodayIso } from '../utils/dates';

interface PdfUploadModalProps {
  open: boolean;
  onClose: () => void;
  onParsed: (payload: ParsedAssignmentPayload) => Promise<void>;
  onLoadSample: () => Promise<void>;
}

const MAX_MB = 15;

export function PdfUploadModal({ open, onClose, onParsed, onLoadSample }: PdfUploadModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [stageText, setStageText] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const validateFile = (file: File): string | null => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) return 'Please choose a PDF file (.pdf).';
    if (file.size === 0) return 'This file appears to be empty.';
    if (file.size > MAX_MB * 1024 * 1024) return `PDF must be smaller than ${MAX_MB} MB.`;
    return null;
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    const msg = validateFile(file);
    if (msg) {
      setError(msg);
      setSelectedFile(null);
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const readAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
      reader.readAsDataURL(file);
    });

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    setStageText('Reading PDF instructions...');

    try {
      const base64Data = await readAsBase64(selectedFile);
      setStageText('Extracting checklist, rubrics, and deadlines...');

      const response = await fetch('/api/parse-assignment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: selectedFile.name,
          mimeType: 'application/pdf',
          base64Data,
          todayIso: getTodayIso(),
        }),
      });

      const body = (await response.json().catch(() => ({}))) as ParsedAssignmentPayload & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(body.error || 'Could not analyze the PDF. Please try again.');
      }

      setStageText('Saving checklist and timeline to your workspace...');
      await onParsed(body);
      setSelectedFile(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while analyzing the PDF.');
    } finally {
      setLoading(false);
      setStageText('');
    }
  };

  const handleSampleClick = async () => {
    setLoading(true);
    setError(null);
    setStageText('Creating sample group assignment...');
    try {
      await onLoadSample();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample assignment.');
    } finally {
      setLoading(false);
      setStageText('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-[2px] px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E6ED]">
          <div>
            <h2 id="upload-modal-title" className="font-display text-lg font-semibold text-[#0F172A]">
              Import assignment PDF
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Splits tasks, requirements, rubrics, and deadlines into plain English.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#EFF2F6] transition-colors disabled:opacity-40 cursor-pointer"
            aria-label="Close upload dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => !loading && inputRef.current?.click()}
            className={`border border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-[#3730A3] bg-[#EEF2FF]'
                : selectedFile
                  ? 'border-[#3730A3]/60 bg-[#F8FAFC]'
                  : 'border-[#CBD2DD] bg-[#F8FAFC] hover:border-[#3730A3]/60'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <div className="w-11 h-11 mx-auto mb-3 rounded-lg bg-white border border-[#E2E6ED] flex items-center justify-center text-[#3730A3]">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileUp className="w-5 h-5" />}
            </div>

            {selectedFile ? (
              <div>
                <p className="text-sm font-medium text-[#0F172A] truncate max-w-xs mx-auto">
                  {selectedFile.name}
                </p>
                <p className="text-xs font-mono text-[#64748B] mt-1 tabular-nums">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to analyze
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-[#0F172A]">
                  Drop your assignment brief PDF here, or click to browse
                </p>
                <p className="text-xs text-[#64748B] mt-1">PDF up to {MAX_MB} MB</p>
              </div>
            )}
          </div>

          {loading && stageText && (
            <div className="flex items-center gap-2.5 text-sm text-[#3730A3] bg-[#EEF2FF] rounded-lg px-4 py-2.5">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{stageText}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2E6ED]">
            <button
              type="button"
              onClick={handleSampleClick}
              disabled={loading}
              className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-4 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              Try sample assignment instead
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-sm font-medium rounded-lg text-[#475569] hover:bg-[#EFF2F6] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!selectedFile || loading}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Analyze PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
