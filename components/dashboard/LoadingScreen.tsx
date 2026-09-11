"use client";

export default function LoadingScreen({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="min-h-screen bg-[#F2F0EF] flex items-center justify-center">
      <div className="text-center">
        <div className="relative w-16 h-16 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full border-4 border-[#0071BC]/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#0071BC] animate-spin"></div>
        </div>
        <p className="text-onyx/60 text-sm font-medium">{message}</p>
      </div>
    </div>
  );
}
