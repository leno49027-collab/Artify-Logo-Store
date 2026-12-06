import { useState } from 'react';
import { Download } from 'lucide-react';

interface DownloadZipButtonProps {
  label?: string;
  className?: string;
}

export function DownloadZipButton({
  label = 'Download Artify_Marketplace.zip',
  className = 'inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer',
}: DownloadZipButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch('/api/download/xampp-zip', {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        throw new Error(`Download failed (${res.status})`);
      }
      const buffer = await res.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Verify ZIP magic bytes ("PK") so an HTML error/proxy page is never saved as a broken .zip
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error('The server returned an invalid archive response.');
      }

      const blob = new Blob([buffer], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'Artify_Marketplace.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download ZIP archive.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading}
        className={className}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{downloading ? 'Preparing ZIP...' : label}</span>
      </button>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
