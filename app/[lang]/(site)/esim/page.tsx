import { DestinationDirectory, directoryMetadata } from "@/components/plans/DestinationDirectory";

type Props = PageProps<"/[lang]/esim">;

export function generateMetadata({ searchParams }: Props) {
  return directoryMetadata("destinations", searchParams);
}

export default function Page() {
  return <DestinationDirectory category="destinations" />;
}
