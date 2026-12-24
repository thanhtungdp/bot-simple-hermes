import { updateOrganization } from './operations/update-organization'

export { describeOrganizationPaths } from './openapi'
export { registerOrganization } from './route'
export const organizationOperations = [updateOrganization]
