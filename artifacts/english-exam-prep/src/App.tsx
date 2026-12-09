import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import { Home } from "@/pages/home";
import { Book } from "@/pages/book";
import { Worksheets } from "@/pages/worksheets";
import { WorksheetView } from "@/pages/worksheet-view";
import { Exam } from "@/pages/exam";
import { Exams } from "@/pages/exams";
import { ExamView } from "@/pages/exam-view";
import { MockExams } from "@/pages/mock-exams";
import { MockExamNew } from "@/pages/mock-exam-new";
import { MockExamView } from "@/pages/mock-exam-view";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/book" component={Book} />
        <Route path="/exam" component={Exam} />
        <Route path="/exams" component={Exams} />
        <Route path="/exams/:id" component={ExamView} />
        <Route path="/mock-exams" component={MockExams} />
        <Route path="/mock-exams/new" component={MockExamNew} />
        <Route path="/mock-exams/:id" component={MockExamView} />
        <Route path="/worksheets" component={Worksheets} />
        <Route path="/worksheets/:id" component={WorksheetView} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
