import { expect } from 'chai';
import { flaser } from 'object-flaser';
import * as schema from '../src';

const { ObjectType, ArrayType, StringType, NumberType, Schema, SchemaModel } = schema;

describe('#ObjectType', () => {
  it('Should be a valid object', () => {
    const schemaData = {
      url: StringType().isURL('Should be a url'),
      user: ObjectType().shape({
        email: StringType().isEmail('Should be an email'),
        age: NumberType().min(18, 'Age should be greater than 18')
      })
    };

    const schema = new Schema(schemaData);

    const checkResult = schema.checkForField('user', {
      user: { email: 'simon.guo@hypers.com', age: 19 }
    });

    expect(checkResult).to.deep.equal({
      hasError: false,
      object: {
        email: { hasError: false },
        age: { hasError: false }
      }
    });

    const checkResult2 = schema.checkForField('user', { user: { email: 'simon.guo', age: 19 } });

    expect(checkResult2).to.deep.equal({
      hasError: true,
      object: {
        email: { hasError: true, errorMessage: 'Should be an email' },
        age: { hasError: false }
      }
    });

    const checkResult3 = schema.checkForField('user', {
      user: {
        email: 'simon.guo@hypers.com',
        age: 17
      }
    });

    expect(checkResult3).to.deep.equal({
      hasError: true,
      object: {
        email: { hasError: false },
        age: { hasError: true, errorMessage: 'Age should be greater than 18' }
      }
    });
  });

  it('Should be checked for object nesting.', () => {
    const schemaData = {
      url: StringType().isURL('Should be a url'),
      user: ObjectType().shape({
        email: StringType().isEmail('Should be an email'),
        age: NumberType().min(18, 'Age should be greater than 18'),
        parent: ObjectType().shape({
          email: StringType().isEmail('Should be an email'),
          age: NumberType().min(50, 'Age should be greater than 50')
        })
      })
    };

    const schema = new Schema(schemaData);

    const checkResult = schema.checkForField('user', {
      user: {
        email: 'simon.guo@hypers.com',
        age: 17,
        parent: { email: 'zicheng', age: 40 }
      }
    });

    expect(checkResult).to.deep.equal({
      hasError: true,
      object: {
        email: { hasError: false },
        age: { hasError: true, errorMessage: 'Age should be greater than 18' },
        parent: {
          hasError: true,
          object: {
            email: { hasError: true, errorMessage: 'Should be an email' },
            age: { hasError: true, errorMessage: 'Age should be greater than 50' }
          }
        }
      }
    });

    const checkResult2 = schema.checkForField('user', {
      user: {
        email: 'simon.guo@hypers.com',
        age: 18,
        parent: { email: 'zicheng@dd.com', age: 50 }
      }
    });

    expect(checkResult2).to.deep.equal({
      hasError: false,
      object: {
        email: { hasError: false },
        age: { hasError: false },
        parent: {
          hasError: false,
          object: {
            email: { hasError: false },
            age: { hasError: false }
          }
        }
      }
    });
  });

  it('Should be a valid object by flaser', () => {
    const schemaData = {
      'data.email': StringType().isEmail('Should be an email'),
      'data.age': NumberType().min(18, 'Should be greater than 18')
    };

    const data = {
      data: { email: 'simon.guo@hypers.com', age: 17 }
    };

    const schema = new Schema(schemaData);
    const checkResult = schema.check(flaser(data));

    expect(checkResult).to.deep.equal({
      'data.email': { hasError: false },
      'data.age': { hasError: true, errorMessage: 'Should be greater than 18' }
    });
  });

  it('Should aync check for object nesting', async () => {
    const schema = new Schema({
      url: StringType().isURL('Should be a url'),
      user: ObjectType().shape({
        email: StringType().addRule(() => {
          return new Promise(resolve => {
            setTimeout(() => resolve(false), 400);
          });
        }, 'Should be an email'),
        age: NumberType().min(18, 'Should be greater than 18')
      })
    });

    const result = await schema.checkAsync({ url: 'url', user: { email: 'a', age: '10' } });

    expect(result).to.deep.equal({
      url: { hasError: true, errorMessage: 'Should be a url' },
      user: {
        hasError: true,
        object: {
          email: { hasError: true, errorMessage: 'Should be an email' },
          age: { hasError: true, errorMessage: 'Should be greater than 18' }
        }
      }
    });
  });

  it('Should be checked for object nesting with nestedObject option.', () => {
    const schema = new Schema({
      url: StringType().isURL('Should be a url'),
      user: ObjectType().shape({
        email: StringType().isEmail('Should be an email'),
        age: NumberType().min(18, 'Age should be greater than 18'),
        parent: ObjectType().shape({
          email: StringType().isEmail('Should be an email').isRequired('Email is required'),
          age: NumberType().min(50, 'Age should be greater than 50')
        })
      })
    });
    const options = { nestedObject: true };

    const checkResult = schema.checkForField(
      'user.parent.age',
      { user: { parent: { age: 40 } } },
      options
    );

    expect(checkResult).to.deep.equal({
      hasError: true,
      errorMessage: 'Age should be greater than 50'
    });

    expect(schema.getCheckResult()).to.deep.equal({
      user: {
        object: {
          parent: {
            object: { age: { hasError: true, errorMessage: 'Age should be greater than 50' } }
          }
        }
      }
    });

    const checkResult2 = schema.checkForField(
      'user.parent.age',
      { user: { parent: { age: 60 } } },
      options
    );

    expect(checkResult2).to.deep.equal({ hasError: false });

    expect(schema.getCheckResult()).to.deep.equal({
      user: { object: { parent: { object: { age: { hasError: false } } } } }
    });

    const checkResult3 = schema.checkForField(
      'user.parent.email',
      { user: { parent: { age: 60 } } },
      options
    );

    expect(checkResult3).to.deep.equal({ hasError: true, errorMessage: 'Email is required' });

    expect(schema.getCheckResult()).to.deep.equal({
      user: {
        object: {
          parent: {
            object: {
              age: { hasError: false },
              email: { hasError: true, errorMessage: 'Email is required' }
            }
          }
        }
      }
    });
  });

  it('Should aync check for object nesting', async () => {
    const schema = new Schema({
      url: StringType().isURL('Should be a url'),
      user: ObjectType().shape({
        email: StringType().isEmail('Should be an email'),
        age: NumberType().min(18, 'Should be greater than 18'),
        parent: ObjectType().shape({
          email: StringType().addRule(value => {
            return new Promise(resolve => {
              setTimeout(() => {
                if (/@/.test(value)) {
                  resolve(true);
                }
                resolve(false);
              }, 400);
            });
          }, 'Should be an email'),
          age: NumberType().min(50, 'Age should be greater than 50')
        })
      })
    });

    const options = { nestedObject: true };

    const result = await schema.checkForFieldAsync(
      'user.parent.email',
      { user: { parent: { email: 'a' } } },
      options
    );

    expect(result).to.deep.equal({ hasError: true, errorMessage: 'Should be an email' });

    const result2 = await schema.checkForFieldAsync(
      'user.parent.email',
      { user: { parent: { email: 'a@a.com' } } },
      options
    );

    expect(result2).to.deep.equal({ hasError: false });
  });

  it('Should not allow empty object', () => {
    const schema = new Schema({
      user: ObjectType().isRequired('User is required')
    });

    const result = schema.check({ user: null });
    expect(result).to.deep.equal({ user: { hasError: true, errorMessage: 'User is required' } });

    const result2 = schema.check({ user: undefined });
    expect(result2).to.deep.equal({ user: { hasError: true, errorMessage: 'User is required' } });

    const result3 = schema.check({ user: false });
    expect(result3).to.deep.equal({
      user: { hasError: true, errorMessage: 'user must be an object' }
    });
  });

  it('Should not allow empty object by async', async () => {
    const schema = new Schema({
      user: ObjectType().isRequired('User is required')
    });

    const result = await schema.checkAsync({ user: null });
    expect(result).to.deep.equal({ user: { hasError: true, errorMessage: 'User is required' } });

    const result2 = await schema.checkAsync({ user: undefined });
    expect(result2).to.deep.equal({ user: { hasError: true, errorMessage: 'User is required' } });

    const result3 = await schema.checkAsync({ user: false });
    expect(result3).to.deep.equal({
      user: { hasError: true, errorMessage: 'user must be an object' }
    });
  });

  it('Should allow empty object', () => {
    const schema = new Schema({
      user: ObjectType()
    });

    const result = schema.check({ user: null });
    expect(result).to.deep.equal({ user: { hasError: false } });
  });

  it('Should allow empty object by async', async () => {
    const schema = new Schema({
      user: ObjectType()
    });

    const result = await schema.checkAsync({ user: null });
    expect(result).to.deep.equal({ user: { hasError: false } });
  });

  it('Should replace default required message', () => {
    const schema = new Schema({
      user: ObjectType().shape({
        email1: StringType().isEmail().isRequired(),
        email2: StringType().isEmail().isRequired('Email is required')
      })
    });

    const result = schema.check({ user: { email1: '', email2: '' } });

    expect(result.user.object.email1.errorMessage).to.equal('email1 is a required field');
    expect(result.user.object.email2.errorMessage).to.equal('Email is required');
  });

  it('Should replace default required message with async', async () => {
    const schema = new Schema({
      user: ObjectType().shape({
        email1: StringType().isEmail().isRequired(),
        email2: StringType().isEmail().isRequired('Email is required')
      })
    });

    const result = await schema.checkAsync({ user: { email1: '', email2: '' } });

    expect(result.user.object.email1.errorMessage).to.equal('email1 is a required field');
    expect(result.user.object.email2.errorMessage).to.equal('Email is required');
  });

  describe('priority', () => {
    it('Should have the correct priority', () => {
      const schema = new Schema({
        user: ObjectType().shape({
          name: StringType()
            .isEmail('error1')
            .addRule(() => false, 'error2')
        })
      });

      const result = schema.check({ user: { name: 'a' } });

      expect(result.user.object).to.deep.equal({
        name: { hasError: true, errorMessage: 'error1' }
      });

      const schema2 = new Schema({
        user: ObjectType().shape({
          name: StringType()
            .isEmail('error1')
            .addRule(() => false, 'error2', true)
        })
      });

      const result2 = schema2.check({ user: { name: 'a' } });

      expect(result2.user.object).to.deep.equal({
        name: { hasError: true, errorMessage: 'error2' }
      });
    });

    it('Should have the correct priority with async', async () => {
      const schema = new Schema({
        user: ObjectType().shape({
          name: StringType()
            .isEmail('error1')
            .addRule(() => false, 'error2')
        })
      });

      const result = await schema.checkAsync({ user: { name: 'a' } });

      expect(result.user.object).to.deep.equal({
        name: { hasError: true, errorMessage: 'error1' }
      });

      const schema2 = new Schema({
        user: ObjectType().shape({
          name: StringType()
            .isEmail('error1')
            .addRule(() => false, 'error2', true)
        })
      });

      const result2 = await schema2.checkAsync({ user: { name: 'a' } });

      expect(result2.user.object).to.deep.equal({
        name: { hasError: true, errorMessage: 'error2' }
      });
    });
  });

  describe('when() inside shape()', () => {
    const createUser = () =>
      ObjectType().shape({
        age: NumberType().isRequired('Age required'),
        consent: StringType().when(schema =>
          schema.age.value < 18 ? StringType().isRequired('Consent required') : StringType()
        )
      });
    const child = {
      hasError: true,
      object: {
        age: { hasError: false },
        consent: { hasError: true, errorMessage: 'Consent required' }
      }
    };
    const adult = {
      hasError: false,
      object: { age: { hasError: false }, consent: { hasError: false } }
    };

    it('Should get the fields of the same object', async () => {
      const model = SchemaModel({ user: createUser() });

      expect(model.check({ user: { age: 10 } })).to.deep.equal({ user: child });
      expect(model.check({ user: { age: 40 } })).to.deep.equal({ user: adult });
      expect(await model.checkAsync({ user: { age: 10 } })).to.deep.equal({ user: child });
    });

    it('Should get the fields of each object in an array', async () => {
      const model = SchemaModel({ users: ArrayType().of(createUser()) });
      const data = { users: [{ age: 10 }, { age: 40 }] };
      const expected = { users: { hasError: true, array: [child, adult] } };

      expect(model.check(data)).to.deep.equal(expected);
      expect(await model.checkAsync(data)).to.deep.equal(expected);
    });

    it('Should not mix the values of a type that is used in two places', async () => {
      const age = NumberType().isRequired('Age required');
      const consent = StringType().when(schema =>
        schema.age.value < 18 ? StringType().isRequired('Consent required') : StringType()
      );
      const model = SchemaModel({ user: ObjectType().shape({ age, consent }), age, consent });
      const data = { user: { age: 40 }, age: 10 };
      const expected = { user: adult, ...child.object };

      expect(model.check(data)).to.deep.equal(expected);
      expect(await model.checkAsync(data)).to.deep.equal(expected);
      expect(model.check({ user: { age: 40 } }).age.errorMessage).to.equal('Age required');
    });

    it('Should use the own fields in a recursive shape', () => {
      const comment = ObjectType();
      comment.shape({
        age: NumberType(),
        replies: ArrayType().of(comment),
        consent: StringType().when(schema =>
          schema.age.value < 18 ? StringType().isRequired('Consent required') : StringType()
        )
      });
      const result = SchemaModel({ comment }).check({
        comment: { age: 10, replies: [{ age: 40 }] }
      });

      expect(result.comment.object.consent).to.deep.equal(child.object.consent);
      expect(result.comment.object.replies.hasError).to.equal(false);
    });

    it('Should pass the schema to array items and to a type returned by when()', async () => {
      const needsConsent = () =>
        StringType().when(schema =>
          schema.age.value < 18 ? StringType().isRequired('Consent required') : StringType()
        );
      const user = {
        age: NumberType(),
        consents: ArrayType().of(needsConsent()),
        nested: StringType().when(() => needsConsent())
      };
      const data = { age: 10, consents: ['yes', ''] };
      const expected = {
        age: { hasError: false },
        consents: { hasError: true, array: [{ hasError: false }, child.object.consent] },
        nested: child.object.consent
      };

      for (const [model, value, result] of [
        [SchemaModel(user), data, expected],
        [
          SchemaModel({ user: ObjectType().shape(user) }),
          { user: data },
          { user: { hasError: true, object: expected } }
        ]
      ]) {
        expect(model.check(value)).to.deep.equal(result);
        expect(await model.checkAsync(value)).to.deep.equal(result);
      }
    });

    it('Should check a sibling that has a when() itself', () => {
      const user = ObjectType().shape({
        age: NumberType(),
        consent: StringType().when(({ age }) =>
          age.value < 18 ? StringType().isRequired('Consent required') : StringType()
        ),
        note: StringType().when(({ consent }) =>
          consent.check().hasError ? StringType().isRequired('Note required') : StringType()
        )
      });
      const model = SchemaModel({ user });

      expect(model.check({ user: { age: 10 } }).user.object.note.hasError).to.equal(true);
      expect(model.check({ user: { age: 40 } }).user.object.note.hasError).to.equal(false);
    });

    it('Should not mix the data of two async checks', async () => {
      const model = SchemaModel({
        age: NumberType(),
        consents: ArrayType().of(
          StringType().when(({ age }) =>
            age.value < 18 ? StringType().isRequired('Consent required') : StringType()
          )
        )
      });
      const results = await Promise.all([
        model.checkAsync({ age: 10, consents: [''] }),
        model.checkAsync({ age: 40, consents: [''] })
      ]);

      expect(results.map(result => result.consents.hasError)).to.deep.equal([true, false]);
    });

    it('Should work when only a nested field is checked', async () => {
      const options = { nestedObject: true };
      const model = SchemaModel({ user: createUser(), users: ArrayType().of(createUser()) });
      const data = { user: { age: 10 }, users: [{ age: 40 }, { age: 10 }] };

      for (const name of ['user.consent', 'users[1].consent']) {
        expect(model.checkForField(name, data, options)).to.deep.equal(child.object.consent);
        expect(await model.checkForFieldAsync(name, data, options)).to.deep.equal(
          child.object.consent
        );
      }
    });
  });
});
