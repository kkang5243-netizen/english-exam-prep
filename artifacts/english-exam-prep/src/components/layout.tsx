import { Link, useLocation } from "wouter";
import { BookOpen, FileText, PlusCircle, ClipboardList, BookCheck, BookCopy } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="bg-primary text-primary-foreground shadow-sm z-10 sticky top-0 no-print">
        <div className="container mx-auto px-4 py-0 flex flex-col">
          <div className="flex items-center justify-center py-1 border-b border-primary-foreground/20">
            <span className="text-xs font-semibold tracking-widest uppercase text-primary-foreground/70">제니스영어</span>
          </div>
          <div className="flex min-w-0 flex-col gap-2 py-2 xl:h-12 xl:flex-row xl:items-center xl:justify-between xl:gap-6 xl:py-0">
          <Link href="/" className="flex min-w-0 items-center gap-2 text-sm font-bold leading-snug sm:text-lg">
            <BookOpen className="h-6 w-6 shrink-0" />
            <span>중2 영어 내신 대비 워크시트 생성기</span>
          </Link>
          <nav aria-label="주 메뉴" className="flex w-full min-w-0 items-center gap-5 overflow-x-auto py-1 xl:w-auto [&>a]:shrink-0 [&>a]:whitespace-nowrap [&_svg]:shrink-0">
            <Link 
              href="/" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location === "/" ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <PlusCircle className="h-4 w-4" />
              새 워크시트 생성
            </Link>
            <Link 
              href="/book" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location === "/book" ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <BookCopy className="h-4 w-4" />
              교재 PDF 통째로
            </Link>
            <Link 
              href="/worksheets" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location.startsWith("/worksheets") ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <FileText className="h-4 w-4" />
              저장된 워크시트
            </Link>
            <Link 
              href="/exam" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location === "/exam" ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <ClipboardList className="h-4 w-4" />
              모의고사 만들기
            </Link>
            <Link 
              href="/exams" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location.startsWith("/exams") && !location.startsWith("/mock-exams") ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <BookCheck className="h-4 w-4" />
              저장된 시험지
            </Link>
            <Link 
              href="/mock-exams" 
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary-foreground/80 ${location.startsWith("/mock-exams") ? "text-primary-foreground" : "text-primary-foreground/60"}`}
            >
              <BookOpen className="h-4 w-4" />
              학교별 모의고사
            </Link>
          </nav>
          </div>
        </div>
      </header>
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
