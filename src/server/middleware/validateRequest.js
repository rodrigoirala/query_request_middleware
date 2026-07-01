
const config = require('config');
const validators = require('../requestValidators');
/**
 * Middleware validar las request según configuración
 * @param ctx
 * @param next
 */
 module.exports = async (ctx, next) => {

  if (ctx.path != '/favicon.ico'){
    const service = ctx.path.replace('/', '');
    const syncValidators = (config.syncServices[service] ? config.syncServices[service].validatorsToApply: []);
    for( const validator of syncValidators ){
      const valid = validators[ validator.name ]( ctx.request[ validator.requestSection]);
      if (!valid){
          ctx.body = { problem: 'Request query malformed. Errors: ', errors: validators[ validator.name ].errors }
          ctx.status = 426;
          return;
      }
    }

    const defValidators = (config.defererServices[service] ? config.defererServices[service].validatorsToApply: []);
    for( const validator of defValidators ){
      const valid = validators[ validator.name ]( ctx.request[ validator.requestSection]);
      if (!valid){
          ctx.body = { problem: 'Request query malformed. Errors: ', errors: validators[ validator.name ].errors }
          ctx.status = 426;
          return;
      }
    }
  }

  await next()
}
