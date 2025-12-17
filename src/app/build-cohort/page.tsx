import { CohortForm } from "@/components/build-cohort/cohort-form";

export default function BuildCohortPage() {
  return (
    <div>
      <h2 className="text-3xl font-bold mb-6">Build Cohort</h2>
      <p className="text-muted-foreground mb-8">
        Create a new cohort by adding brands and selecting job titles. The system will search Apollo.io
        for contacts at each brand matching the selected titles.
      </p>
      <CohortForm />
    </div>
  );
}
