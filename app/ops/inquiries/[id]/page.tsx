import { InquiryWorkspace } from "@/components/inquiry-workspace";

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InquiryWorkspace id={id}/>;
}
