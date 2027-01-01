import { MixedType, arrayTypeSchemaSpec } from './MixedType';
import { PlainObject, CheckResult, ErrorMessageType, SchemaGetter } from './types';
import { ArrayTypeLocale } from './locales';

export class ArrayType<DataType = any, E = ErrorMessageType> extends MixedType<
  any[],
  DataType,
  E,
  ArrayTypeLocale
> {
  [arrayTypeSchemaSpec]:
    | MixedType<any, DataType, E>
    | readonly (MixedType<any, DataType, E> | undefined)[];
  private isArrayTypeNested = false;

  constructor(errorMessage?: E | string) {
    super('array');
    super.pushRule({
      onValid: v => {
        // Skip array type check for nested array elements
        if (this.isArrayTypeNested) {
          return true;
        }
        return Array.isArray(v);
      },
      errorMessage: errorMessage || this.locale.type
    });
  }

  rangeLength(
    minLength: number,
    maxLength: number,
    errorMessage: E | string = this.locale.rangeLength
  ) {
    super.pushRule({
      onValid: (value: string[]) => value.length >= minLength && value.length <= maxLength,
      errorMessage,
      params: { minLength, maxLength }
    });
    return this;
  }

  minLength(minLength: number, errorMessage: E | string = this.locale.minLength) {
    super.pushRule({
      onValid: value => value.length >= minLength,
      errorMessage,
      params: { minLength }
    });

    return this;
  }

  maxLength(maxLength: number, errorMessage: E | string = this.locale.maxLength) {
    super.pushRule({
      onValid: value => value.length <= maxLength,
      errorMessage,
      params: { maxLength }
    });
    return this;
  }

  unrepeatable(errorMessage: E | string = this.locale.unrepeatable) {
    super.pushRule({
      onValid: items => {
        const hash: PlainObject = {};
        for (const i in items) {
          if (hash[items[i]]) {
            return false;
          }
          hash[items[i]] = true;
        }
        return true;
      },
      errorMessage
    });

    return this;
  }

  /**
   * Validate only the explicitly configured array positions.
   */
  ofIndexed(types: readonly (MixedType<any, DataType, E> | undefined)[]) {
    const positionTypes = types.slice();
    this[arrayTypeSchemaSpec] = positionTypes;

    const positions: [number, MixedType<any, DataType, E>][] = [];
    positionTypes.forEach((type, index) => {
      if (type !== undefined) positions.push([index, type]);
    });

    const positionName = (fieldName: string | string[] | undefined, index: number) => {
      const path = Array.isArray(fieldName)
        ? fieldName
        : fieldName === undefined
        ? []
        : [fieldName];
      return [...path, `[${index}]`];
    };
    const summarize = (results: CheckResult<string | E>[]): CheckResult<string | E> => {
      const array: CheckResult<string | E>[] = [];
      positions.forEach(([index], position) => {
        array[index] = results[position];
      });
      return { hasError: results.some(result => result.hasError), array };
    };

    super.pushRule({
      onValid: (items, data, fieldName, getSchema) => {
        if (!Array.isArray(items)) return { hasError: true, errorMessage: this.locale.type };
        return summarize(
          positions.map(([index, type]) =>
            type.check(items[index], data, positionName(fieldName, index), getSchema)
          )
        );
      },
      onValidAsync: async (items, data, fieldName, getSchema) => {
        if (!Array.isArray(items)) return { hasError: true, errorMessage: this.locale.type };
        const results = await Promise.all(
          positions.map(([index, type]) =>
            type.checkAsync(items[index], data, positionName(fieldName, index), {
              syncRuleMessageOrder: true,
              getSchema
            })
          )
        );
        return summarize(results);
      }
    });

    return this;
  }

  of(...types: MixedType<any, DataType, E>[]) {
    const onValidAsync = async (
      items: any[],
      data?: DataType,
      fieldName?: string | string[],
      getSchema?: SchemaGetter
    ) => {
      if (!Array.isArray(items)) {
        if (types.length === 1 && this.isArrayTypeNested) {
          return types[0].checkAsync(items, data, fieldName, {
            syncRuleMessageOrder: true,
            getSchema
          });
        }
        return { hasError: true, errorMessage: this.locale.type };
      }

      const checkResults = await Promise.all(
        items.map(async (value, index) => {
          const name = Array.isArray(fieldName)
            ? [...fieldName, `[${index}]`]
            : [fieldName, `[${index}]`];
          const type = types.length === 1 ? types[0] : types[index];
          return type.checkAsync(value, data, name as string[], {
            syncRuleMessageOrder: true,
            getSchema
          });
        })
      );
      return {
        hasError: checkResults.some(item => item?.hasError),
        array: checkResults
      } as CheckResult<string | E>;
    };

    if (types.length === 1) {
      const type = types[0];
      this[arrayTypeSchemaSpec] = type;

      // Mark inner ArrayType as nested when dealing with nested arrays
      if (type instanceof ArrayType) {
        type.isArrayTypeNested = true;
      }

      super.pushRule({
        onValidAsync,
        onValid: (items, data, fieldName, getSchema) => {
          // For non-array values in nested arrays, pass directly to inner type validation
          if (!Array.isArray(items) && this.isArrayTypeNested) {
            return type.check(items, data, fieldName, getSchema);
          }

          // For non-array values in non-nested arrays, return array type error
          if (!Array.isArray(items)) {
            return {
              hasError: true,
              errorMessage: this.locale.type
            };
          }

          const checkResults = items.map((value, index) => {
            const name = Array.isArray(fieldName)
              ? [...fieldName, `[${index}]`]
              : [fieldName, `[${index}]`];

            return type.check(value, data, name as string[], getSchema);
          });
          const hasError = !!checkResults.find(item => item?.hasError);

          return {
            hasError,
            array: checkResults
          } as CheckResult<string | E>;
        }
      });
    } else {
      this[arrayTypeSchemaSpec] = types;
      super.pushRule({
        onValidAsync,
        onValid: (items, data, fieldName, getSchema) => {
          const checkResults = items.map((value, index) => {
            const name = Array.isArray(fieldName)
              ? [...fieldName, `[${index}]`]
              : [fieldName, `[${index}]`];

            return types[index].check(value, data, name as string[], getSchema);
          });
          const hasError = !!checkResults.find(item => item?.hasError);

          return {
            hasError,
            array: checkResults
          } as CheckResult<string | E>;
        }
      });
    }

    return this;
  }
}

export default function getArrayType<DataType = any, E = string>(errorMessage?: E) {
  return new ArrayType<DataType, E>(errorMessage);
}
