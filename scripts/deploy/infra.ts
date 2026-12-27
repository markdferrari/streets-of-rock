import { readFileSync } from 'node:fs';
export function routingCode(buildId: string, publicationId: string): string {
    if (!/^([a-f0-9]{64})?$/.test(buildId) || !/^([a-zA-Z0-9-]{1,100})?$/.test(publicationId) || !!buildId !== !!publicationId)
        throw new Error('Invalid build/publication identifiers');
    const template = JSON.parse(readFileSync('infra/aws/hosting.template.json', 'utf8'));
    return template.Resources.Router.Properties.FunctionCode['Fn::Sub'].replaceAll('${ActiveBuildId}', buildId).replaceAll('${ActivePublicationId}', publicationId);
}
