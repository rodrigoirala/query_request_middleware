const Ajv = require('ajv');
const customRegex = require('../common/regex'); 

let ajv = new Ajv({ removeAdditional: true });

const getPersonaQrySchema = {
  type: "object",
  additionalProperties: false,
  properties:{
    nroDocumento: { type: "string", default: "", minLength: 7, maxLength: 9, pattern: customRegex.idNumber.source },
    sexo: {enum: ['F', 'M'] },
  },
  required: ["nroDocumento", 
            "sexo"]
};

const queueResponseSchema = {
  type: "object",
  additionalProperties: false,
  properties:{
    status: { type: "string", default: ""},
    body: { type: "string", default: ""},
    tracking: { type: "string", default: ""}
  },
  required: ["body", 
            "tracking"]
};


let validatorPersona = ajv.compile( getPersonaQrySchema );
let validatorQueueResponse = ajv.compile( queueResponseSchema );

module.exports = {
  qryRenaperValidator: validatorRenaper,
  queueResponseValidator: validatorQueueResponse
};
