
import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useMemo, useState } from "react";

const API_URL = "http://localhost:8080/api";

const formatDuration = (seconds) => {
  const total = Number(seconds || 0);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m ${remainingSeconds}s`;
};

const formatFileSize = (bytes) => {
  const size = Number(bytes || 0);

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const Recordings = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [recordings, setRecordings] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const getAuthHeaders = useCallback(async () => {
    const token = await getToken();

    if (!token) {
      throw new Error("Authentication token not available. Please sign in again.");
    }

    return {
      Authorization: `Bearer ${token}`,
    };
  }, [getToken]);

  const fetchRecordings = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      setError("Please sign in to view your recordings.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const headers = await getAuthHeaders();

      const response = await fetch(`${API_URL}/recordings`, {
        method: "GET",
        headers,
      });

      if (!response.ok) {
        throw new Error(`Failed to load recordings (${response.status})`);
      }

      const data = await response.json();
      setRecordings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load recordings.");
    } finally {
      setLoading(false);
    }
  }, [isLoaded, isSignedIn, getAuthHeaders]);

  useEffect(() => {
    fetchRecordings();
  }, [fetchRecordings]);

  const filteredRecordings = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    if (!searchText) return recordings;

    return recordings.filter((recording) => {
      return (
        (recording.title || "").toLowerCase().includes(searchText) ||
        (recording.fileName || "").toLowerCase().includes(searchText) ||
        String(recording.meetingId || "").toLowerCase().includes(searchText)
      );
    });
  }, [recordings, search]);

  const handleDownload = async (recording) => {
    try {
      setDownloadingId(recording.id);
      setError("");

      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/recordings/${recording.id}/download`,
        {
          method: "GET",
          headers,
        }
      );

      if (!response.ok) {
        throw new Error("Unable to download recording.");
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = recording.fileName || `recording-${recording.id}.webm`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      setError(err.message || "Download failed.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (recording) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${recording.title || recording.fileName}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(recording.id);
      setError("");

      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/recordings/${recording.id}`,
        {
          method: "DELETE",
          headers,
        }
      );

      if (!response.ok) {
        throw new Error("Unable to delete recording.");
      }

      setRecordings((previous) =>
        previous.filter((item) => item.id !== recording.id)
      );
    } catch (err) {
      setError(err.message || "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  };

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8 text-center">
        <p className="text-gray-600">Loading recordings...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Meeting Recordings
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              View, search and download your saved meeting recordings.
            </p>
          </div>

          <button
            onClick={fetchRecordings}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title, file name or meeting ID..."
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
          />
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Recordings</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {recordings.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Storage Used</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {formatFileSize(
                recordings.reduce(
                  (total, recording) => total + Number(recording.fileSize || 0),
                  0
                )
              )}
            </p>
          </div>
        </div>

        {filteredRecordings.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mb-4 text-5xl">🎥</div>
            <h2 className="text-xl font-semibold text-gray-800">
              No recordings found
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              {search
                ? "Try another search term."
                : "Your saved meeting recordings will appear here."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRecordings.map((recording) => (
              <div
                key={recording.id}
                className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-2xl">
                    🎥
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold text-gray-900">
                      {recording.title || "Meeting Recording"}
                    </h3>

                    <p className="mt-1 truncate text-sm text-gray-500">
                      {recording.fileName}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                      <span>
                        Meeting: {recording.meetingId}
                      </span>

                      <span>
                        Duration: {formatDuration(recording.durationSeconds)}
                      </span>

                      <span>
                        Size: {formatFileSize(recording.fileSize)}
                      </span>

                      <span>
                        {recording.createdAt
                          ? new Date(recording.createdAt).toLocaleString()
                          : "Date unavailable"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleDownload(recording)}
                    disabled={downloadingId === recording.id}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {downloadingId === recording.id
                      ? "Downloading..."
                      : "Download"}
                  </button>

                  <button
                    onClick={() => handleDelete(recording)}
                    disabled={deletingId === recording.id}
                    className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingId === recording.id
                      ? "Deleting..."
                      : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

export default Recordings;
