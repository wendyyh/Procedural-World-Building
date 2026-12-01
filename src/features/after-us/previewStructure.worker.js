import { createPreviewStructure } from './previewModel.js'

let district
self.onmessage = ({ data }) => {
  if (data.model) {
    district = data
    return
  }
  const { year } = data
  self.postMessage({ year, structure: createPreviewStructure(district, year) })
}
