import { Suspense } from 'react';
import TrackerBoard from '@/components/tracker/TrackerBoard';

export default function TrackerPage() {
    return (
        <main className="min-h-screen w-full bg-[#f7f9fc] px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
            <div className="mx-auto max-w-7xl">
                {/* The board reads ?view= with useSearchParams, which needs a Suspense boundary. */}
                <Suspense>
                    <TrackerBoard />
                </Suspense>
            </div>
        </main>
    );
}
