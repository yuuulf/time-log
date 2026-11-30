/** プロジェクトに紐づいたクライアント */
type GroupClient = { id: number; name: string };

/** クライアントごとのまとまり */
export type ClientGroup<P> = {
  client: GroupClient;
  projects: P[];
};

/**
 * プロジェクトをクライアントなしのものと、クライアントごとのまとまり（クライアントの登録順＝id の順）に分ける。
 * まとまりの中は受け取った順（登録順）のまま
 */
export function groupProjectsByClient<P extends { client: GroupClient | null }>(
  projects: P[],
): {
  withoutClient: P[];
  groups: ClientGroup<P>[];
} {
  const withoutClient: P[] = [];
  const groups = new Map<number, ClientGroup<P>>();
  for (const project of projects) {
    if (!project.client) {
      withoutClient.push(project);
      continue;
    }
    const group = groups.get(project.client.id) ?? {
      client: project.client,
      projects: [],
    };
    group.projects.push(project);
    groups.set(project.client.id, group);
  }
  return {
    withoutClient,
    groups: [...groups.values()].sort((a, b) => a.client.id - b.client.id),
  };
}
