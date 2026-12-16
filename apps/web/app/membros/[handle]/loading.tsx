import { Card, CardContent } from '@/components/ui/card';

export default function Loading() {
  return (
    <Card className="mx-auto max-w-190">
      <CardContent>
        <p role="status" className="text-body text-muted-foreground">
          Carregando…
        </p>
      </CardContent>
    </Card>
  );
}
