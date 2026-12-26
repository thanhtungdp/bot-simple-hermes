import { showForm, submitForm } from './operations/answer'
import { createForm, deleteForm, listForms, updateForm } from './operations/manage'

export { registerForms } from './route'
export const formOperations = [listForms, createForm, updateForm, deleteForm, showForm, submitForm]
