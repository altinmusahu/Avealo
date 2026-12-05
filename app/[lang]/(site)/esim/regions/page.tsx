import { DestinationDirectory, directoryMetadata } from "@/components/plans/DestinationDirectory";

type Props = PageProps<"/[lang]/esim/regions">;

export function generateMetadata({ searchParams }: Props) {
  return directoryMetadata("regions", searchParams);
}

export default function Page() {
  return <DestinationDirectory category="regions" />;
}
