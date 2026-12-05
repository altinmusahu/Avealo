import { DestinationDirectory, directoryMetadata } from "@/components/plans/DestinationDirectory";

type Props = PageProps<"/[lang]/esim/countries">;

export function generateMetadata({ searchParams }: Props) {
  return directoryMetadata("countries", searchParams);
}

export default function Page() {
  return <DestinationDirectory category="countries" />;
}
