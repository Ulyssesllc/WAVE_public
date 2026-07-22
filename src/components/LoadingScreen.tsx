export default function LoadingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-root">
      <div className="flex flex-col items-center space-y-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-content2/10 border-t-indigo-500" />
        <p className="text-sm font-medium text-content2/40 animate-pulse">Loading Wave</p>
      </div>
    </div>
  );
}
